import { and, eq, sql, or, like, desc } from "drizzle-orm";
import { db } from "../db";
import { productos, clientes, usuarios, facturas, facturaItems, movimientosCuenta } from "../db/schema";
import { ApiError } from "../api-error";
import { validate } from "../http";
import { facturaCreateSchema, anulacionSchema } from "../schemas";
import { isoUtc, numeroFormateado, arDayStartMs, arDayEndMs } from "../format";
import { moverStock, type StockTx } from "./stock";
import { saldoCliente } from "./clientes";
import { requireRole, type AuthUser } from "../auth";

const PUNTO_VENTA = () => Number(process.env.PUNTO_VENTA ?? 1) || 1;

async function facturaCompleta(tx: StockTx, id: number): Promise<any> {
  const frows = await tx.select().from(facturas).where(eq(facturas.id, id)).limit(1);
  const f = frows[0];
  if (!f) throw ApiError.noEncontrado("Factura no encontrada.");
  const items = await tx.select().from(facturaItems).where(eq(facturaItems.facturaId, id)).orderBy(facturaItems.id);
  const vendedor = await tx.select({ id: usuarios.id, nombre: usuarios.nombre }).from(usuarios).where(eq(usuarios.id, f.vendedorId)).limit(1);
  let cliente = null;
  if (f.clienteId != null) {
    const c = await tx.select().from(clientes).where(eq(clientes.id, f.clienteId)).limit(1);
    if (c[0]) cliente = { id: c[0].id, nombre: c[0].nombre, tipoDoc: c[0].tipoDoc, nroDoc: c[0].nroDoc, domicilio: c[0].domicilio ?? null };
  }
  const pago: Record<string, unknown> = { forma: f.formaPago };
  if (f.formaPago === "contado") {
    pago.montoRecibido = f.montoRecibido ?? null;
    pago.vuelto = f.montoRecibido == null ? 0 : f.montoRecibido - f.total;
  }
  if (f.formaPago === "tarjeta") {
    pago.tarjeta = { tipo: f.tarjetaTipo, marca: f.tarjetaMarca, ultimos4: f.tarjetaUltimos4 };
  }
  const base: Record<string, unknown> = {
    id: f.id, puntoVenta: f.puntoVenta, numero: f.numero, numeroFormateado: f.numeroFormateado,
    fecha: isoUtc(f.fecha), estado: f.estado, cliente, vendedor: vendedor[0] ?? null,
    items: items.map((i) => ({ productoId: i.productoId, codigo: i.codigo, descripcion: i.descripcion, cantidad: i.cantidad, precioUnitario: i.precioUnitario, subtotal: i.subtotal })),
    total: f.total, pago,
  };
  if (f.formaPago === "cuenta_corriente" && f.clienteId != null) {
    base.saldoCliente = await saldoCliente(f.clienteId, tx as unknown as typeof db);
  }
  if (f.estado === "anulada") {
    const usu = f.anulacionUsuarioId != null
      ? await tx.select({ id: usuarios.id, nombre: usuarios.nombre }).from(usuarios).where(eq(usuarios.id, f.anulacionUsuarioId)).limit(1) : [];
    base.anulacion = { fecha: isoUtc(f.anulacionFecha), motivo: f.anulacionMotivo, usuario: usu[0] ?? null };
  }
  return base;
}

// RF-V1..RF-V6, reglas 1-10, 11.6. Emitir factura = UNA transaccion.
// El cliente manda productos y cantidades; precios/subtotales/total los calcula el servidor.
export async function crearFactura(user: AuthUser, data: unknown, opts?: { fecha?: number }) {
  const input = validate(facturaCreateSchema, data); // 1. valida cuerpo
  const pv = PUNTO_VENTA();
  return db.transaction(async (tx) => {
    // 2. cliente (activo; cuenta corriente habilitada; regla 6)
    let cliente = null;
    if (input.clienteId != null) {
      const crows = await tx.select().from(clientes).where(eq(clientes.id, input.clienteId)).limit(1);
      cliente = crows[0] ?? null;
      if (!cliente) throw ApiError.noEncontrado("Cliente no encontrado.");
      if (!cliente.activo) throw new ApiError(422, "CUENTA_CORRIENTE_NO_HABILITADA", "El cliente no esta activo.");
    }
    const formaPago = input.pago.forma;
    if (formaPago === "cuenta_corriente") {
      if (!cliente) throw new ApiError(422, "CUENTA_CORRIENTE_NO_HABILITADA", "Cuenta corriente requiere cliente registrado.");
      if (!cliente.cuentaCorriente) throw new ApiError(422, "CUENTA_CORRIENTE_NO_HABILITADA", "El cliente no tiene cuenta corriente habilitada.");
    }
    // 3. existencia + 4. precio actual del servidor (reglas 1,3)
    type Item = { productoId: number; codigo: string; descripcion: string; cantidad: number; precioUnitario: number; subtotal: number };
    const itemsResueltos: Item[] = [];
    const stockFaltante: { productoId: number; solicitado: number; disponible: number }[] = [];
    let total = 0;
    for (const it of input.items) {
      const prows = await tx.select().from(productos).where(eq(productos.id, it.productoId)).limit(1);
      const p = prows[0];
      if (!p) throw ApiError.noEncontrado("Producto " + it.productoId + " no encontrado.");
      if (!p.activo) throw new ApiError(422, "PRODUCTO_INACTIVO", "El producto " + p.codigo + " esta dado de baja.");
      if (p.existencia < it.cantidad) stockFaltante.push({ productoId: p.id, solicitado: it.cantidad, disponible: p.existencia });
      const subtotal = p.precio * it.cantidad;
      total += subtotal;
      itemsResueltos.push({ productoId: p.id, codigo: p.codigo, descripcion: p.descripcion, cantidad: it.cantidad, precioUnitario: p.precio, subtotal });
    }
    if (stockFaltante.length > 0) throw new ApiError(409, "STOCK_INSUFICIENTE", "No hay existencia suficiente.", stockFaltante);
    // 5. contado cubre total; cuenta corriente no supera limite (reglas 7,8; 11.6)
    let montoRecibido: number | null = null;
    if (formaPago === "contado") {
      montoRecibido = input.pago.forma === "contado" ? (input.pago.montoRecibido ?? total) : total;
      if (montoRecibido < total) throw new ApiError(422, "MONTO_INSUFICIENTE", "El monto recibido no cubre el total.", { total, montoRecibido });
    }
    if (formaPago === "cuenta_corriente" && cliente) {
      const saldoActual = await saldoCliente(cliente.id, tx as unknown as typeof db);
      const saldoNuevo = saldoActual + total;
      if (cliente.limiteCredito != null && saldoNuevo > cliente.limiteCredito) {
        throw new ApiError(422, "LIMITE_CREDITO_EXCEDIDO", "El saldo nuevo supera el limite de credito.", { saldoActual, limite: cliente.limiteCredito, excedente: saldoNuevo - cliente.limiteCredito });
      }
    }
    // 6. numero correlativo sin huecos (regla 4), asignado al confirmar dentro de la transaccion
    const numRows = await tx.select({ n: sql<number>`COALESCE(MAX(numero),0)+1` }).from(facturas).where(eq(facturas.puntoVenta, pv));
    const numero = Number(numRows[0]?.n ?? 1);
    const fecha = opts?.fecha ?? Date.now();
    const numeroForm = numeroFormateado(pv, numero);
    let tarjetaTipo: "debito" | "credito" | null = null, tarjetaMarca: string | null = null, tarjetaUltimos4: string | null = null;
    if (formaPago === "tarjeta" && input.pago.forma === "tarjeta") {
      tarjetaTipo = input.pago.tarjeta.tipo; tarjetaMarca = input.pago.tarjeta.marca; tarjetaUltimos4 = input.pago.tarjeta.ultimos4;
    }
    // 7. factura + renglones (descripcion y precio copiados del catalogo; regla 3)
    const [factura] = await tx.insert(facturas).values({
      puntoVenta: pv, numero, numeroFormateado: numeroForm, fecha, total, formaPago,
      clienteId: input.clienteId ?? null, vendedorId: user.id, estado: "emitida",
      montoRecibido, tarjetaTipo, tarjetaMarca, tarjetaUltimos4, createdAt: fecha,
    }).returning();
    for (const it of itemsResueltos) {
      await tx.insert(facturaItems).values({ facturaId: factura.id, ...it, createdAt: fecha });
    }
    // 8. descontar existencia + movimiento de venta por renglon (reglas 1,2; 11.6 pasos 3 y 8)
    for (const it of itemsResueltos) {
      await moverStock(tx, { productoId: it.productoId, tipo: "venta", cantidad: -it.cantidad, motivo: "Venta", referenciaFacturaId: factura.id, usuarioId: user.id, fecha });
    }
    // 9. si es cuenta corriente, debito (regla 7)
    if (formaPago === "cuenta_corriente" && factura.clienteId != null) {
      await tx.insert(movimientosCuenta).values({ clienteId: factura.clienteId, tipo: "debito", importe: total, fecha, descripcion: "Factura " + numeroForm, facturaId: factura.id, pagoId: null, createdAt: fecha });
    }
    return facturaCompleta(tx, factura.id);
  });
}

// RF-V9, regla 5, 11.6. Anulacion (admin verificado en la ruta). Reingresa stock + credito. Nunca se borra.
export async function anularFactura(user: AuthUser, id: number, data: unknown) {
  requireRole(user, ["admin"]);
  const input = validate(anulacionSchema, data);
  return db.transaction(async (tx) => {
    const frows = await tx.select().from(facturas).where(eq(facturas.id, id)).limit(1);
    const f = frows[0];
    if (!f) throw ApiError.noEncontrado("Factura no encontrada.");
    if (f.estado === "anulada") throw new ApiError(409, "FACTURA_ANULADA", "La factura ya esta anulada.");
    const items = await tx.select().from(facturaItems).where(eq(facturaItems.facturaId, id));
    const fecha = Date.now();
    await tx.update(facturas).set({ estado: "anulada", anulacionFecha: fecha, anulacionUsuarioId: user.id, anulacionMotivo: input.motivo }).where(eq(facturas.id, id));
    for (const it of items) {
      await moverStock(tx, { productoId: it.productoId, tipo: "anulacion", cantidad: it.cantidad, motivo: "Anulacion " + f.numeroFormateado, referenciaFacturaId: id, usuarioId: user.id, fecha });
    }
    if (f.formaPago === "cuenta_corriente" && f.clienteId != null) {
      await tx.insert(movimientosCuenta).values({ clienteId: f.clienteId, tipo: "credito", importe: f.total, fecha, descripcion: "Anulacion factura " + f.numeroFormateado, facturaId: id, pagoId: null, createdAt: fecha });
    }
    return facturaCompleta(tx, id);
  });
}

export type ListarFacturasParams = { q?: string; desde?: string; hasta?: string; clienteId?: number; vendedorId?: number; forma?: string; estado?: string; page?: number; pageSize?: number };

// RF-V8. Filtros + busqueda + paginado; mas nueva primero; totalEmitido de las emitidas que cumplen el filtro.
export async function listarFacturas(user: AuthUser, p: ListarFacturasParams) {
  const page = Math.max(1, p.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, p.pageSize ?? 20));
  const conds = [];
  if (p.q && p.q.trim()) {
    const q = "%" + p.q.trim().toLowerCase() + "%";
    conds.push(or(like(sql`lower(facturas.numero_formateado)`, q), sql`facturas.cliente_id IN (SELECT id FROM clientes WHERE lower(nombre) LIKE ${q})`, like(facturas.numeroFormateado, p.q.trim() + "%")));
  }
  if (p.desde) conds.push(sql`${facturas.fecha} >= ${arDayStartMs(p.desde)}`);
  if (p.hasta) conds.push(sql`${facturas.fecha} <= ${arDayEndMs(p.hasta)}`);
  if (p.clienteId != null) conds.push(eq(facturas.clienteId, p.clienteId));
  if (p.vendedorId != null) conds.push(eq(facturas.vendedorId, p.vendedorId));
  if (p.forma) conds.push(eq(facturas.formaPago, p.forma as never));
  if (p.estado) conds.push(eq(facturas.estado, p.estado as never));
  const where = conds.length ? and(...conds) : undefined;
  const totalRows = await db.select({ total: sql<number>`count(*)` }).from(facturas).where(where);
  const total = Number(totalRows[0]?.total ?? 0);
  const emitidaConds = [...conds, eq(facturas.estado, "emitida")];
  const totEmitRows = await db.select({ s: sql<number>`COALESCE(SUM(${facturas.total}),0)` }).from(facturas).where(and(...emitidaConds));
  const totalEmitido = Number(totEmitRows[0]?.s ?? 0);
  const rows = await db.select().from(facturas).where(where).orderBy(desc(facturas.fecha), desc(facturas.id)).limit(pageSize).offset((page - 1) * pageSize);
  const data = await Promise.all(rows.map(async (f) => {
    let clienteNombre: string | null = null;
    if (f.clienteId != null) { const c = await db.select({ nombre: clientes.nombre }).from(clientes).where(eq(clientes.id, f.clienteId)).limit(1); clienteNombre = c[0]?.nombre ?? null; }
    const v = await db.select({ nombre: usuarios.nombre }).from(usuarios).where(eq(usuarios.id, f.vendedorId)).limit(1);
    return { id: f.id, puntoVenta: f.puntoVenta, numero: f.numero, numeroFormateado: f.numeroFormateado, fecha: isoUtc(f.fecha), total: f.total, formaPago: f.formaPago, estado: f.estado, clienteId: f.clienteId ?? null, clienteNombre, vendedorId: f.vendedorId, vendedorNombre: v[0]?.nombre ?? null };
  }));
  return { data, page, pageSize, total, totalEmitido };
}

export async function obtenerFactura(user: AuthUser, id: number) { return facturaCompleta(db, id); }

export async function proximoNumero(user: AuthUser) {
  const pv = PUNTO_VENTA();
  const rows = await db.select({ n: sql<number>`COALESCE(MAX(numero),0)+1` }).from(facturas).where(eq(facturas.puntoVenta, pv));
  const numero = Number(rows[0]?.n ?? 1);
  return { numeroFormateado: numeroFormateado(pv, numero) };
}
