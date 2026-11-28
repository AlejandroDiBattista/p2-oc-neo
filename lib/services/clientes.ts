import { and, eq, sql, or, like, desc, asc } from "drizzle-orm";
import { db } from "../db";
import { clientes, movimientosCuenta, facturas, type Cliente } from "../db/schema";
import { ApiError } from "../api-error";
import { validate } from "../http";
import { normDoc, isoUtc } from "../format";
import { clienteCreateSchema, clienteUpdateSchema, pagoSchema } from "../schemas";
import type { AuthUser } from "../auth";

// saldo = débitos - créditos (regla 7, 10.2). Fuente única de verdad: movimientos_cuenta.
export async function saldoCliente(clienteId: number, tx: typeof db = db): Promise<number> {
  const rows = await tx
    .select({
      saldo: sql<number>`COALESCE(SUM(CASE WHEN ${movimientosCuenta.tipo} = 'debito' THEN ${movimientosCuenta.importe} ELSE -${movimientosCuenta.importe} END), 0)`,
    })
    .from(movimientosCuenta)
    .where(eq(movimientosCuenta.clienteId, clienteId));
  return Number(rows[0]?.saldo ?? 0);
}

export type ClienteDTO = ReturnType<typeof clienteDTO>;
export function clienteDTO(c: Cliente, saldo: number) {
  return {
    id: c.id,
    tipoDoc: c.tipoDoc,
    nroDoc: c.nroDoc,
    nombre: c.nombre,
    domicilio: c.domicilio ?? null,
    telefono: c.telefono ?? null,
    email: c.email ?? null,
    cuentaCorriente: c.cuentaCorriente,
    limiteCredito: c.limiteCredito ?? null,
    saldo,
    // disponible = limite - saldo; null si no tiene límite (11.5)
    disponible: c.limiteCredito == null ? null : c.limiteCredito - saldo,
    activo: c.activo,
    createdAt: isoUtc(c.createdAt),
  };
}

async function nroDocLibre(nroDocNorm: string, excluirId?: number) {
  const conds = [eq(clientes.nroDocNorm, nroDocNorm)];
  const rows = await db.select({ id: clientes.id }).from(clientes).where(and(...conds)).limit(5);
  if (rows.some((r) => r.id !== excluirId)) throw new ApiError(409, "DOCUMENTO_DUPLICADO", "Ya existe un cliente con ese documento.");
}

// RF-C2, RF-C1, RF-V2. Permiso: ambos roles pueden dar de alta.
export async function crearCliente(user: AuthUser, data: unknown): Promise<ClienteDTO> {
  const input = validate(clienteCreateSchema, data); // 1. valida esquema
  const nroDocNorm = normDoc(input.nroDoc);
  if (nroDocNorm.length === 0) throw ApiError.validacion("Número de documento inválido.", [{ campo: "nroDoc", mensaje: "Es obligatorio." }]);
  await nroDocLibre(nroDocNorm);
  const [c] = await db.insert(clientes).values({
    tipoDoc: input.tipoDoc,
    nroDoc: input.nroDoc,
    nroDocNorm,
    nombre: input.nombre,
    domicilio: input.domicilio ?? null,
    telefono: input.telefono ?? null,
    email: input.email ? input.email : null,
    cuentaCorriente: input.cuentaCorriente ?? false,
    limiteCredito: input.limiteCredito ?? null,
    activo: true,
    createdAt: Date.now(),
  }).returning();
  return clienteDTO(c, 0);
}

// RF-C2, RF-C7. PATCH cualquier campo + activo. 422 SALDO_PENDIENTE al desactivar o quitar cuenta con saldo != 0 (11.5).
export async function actualizarCliente(user: AuthUser, id: number, data: unknown): Promise<ClienteDTO> {
  const input = validate(clienteUpdateSchema, data);
  const rows = await db.select().from(clientes).where(eq(clientes.id, id)).limit(1);
  const actual = rows[0];
  if (!actual) throw ApiError.noEncontrado("Cliente no encontrado.");
  const saldo = await saldoCliente(id);

  // no se puede desactivar ni quitar la cuenta corriente con saldo distinto de cero (11.5)
  const desactiva = input.activo === false && actual.activo === true;
  const quitaCuenta = input.cuentaCorriente === false && actual.cuentaCorriente === true;
  if ((desactiva || quitaCuenta) && saldo !== 0) throw new ApiError(422, "SALDO_PENDIENTE", "El cliente tiene saldo pendiente.");

  const nroDoc = input.nroDoc ?? actual.nroDoc;
  const nroDocNorm = normDoc(nroDoc);
  if (input.nroDoc !== undefined) {
    if (nroDocNorm.length === 0) throw ApiError.validacion("Número de documento inválido.", [{ campo: "nroDoc", mensaje: "Es obligatorio." }]);
    await nroDocLibre(nroDocNorm, id);
  }

  const [c] = await db.update(clientes).set({
    tipoDoc: input.tipoDoc ?? actual.tipoDoc,
    nroDoc,
    nroDocNorm,
    nombre: input.nombre ?? actual.nombre,
    domicilio: input.domicilio === undefined ? actual.domicilio : (input.domicilio ?? null),
    telefono: input.telefono === undefined ? actual.telefono : (input.telefono ?? null),
    email: input.email === undefined ? actual.email : (input.email ? input.email : null),
    cuentaCorriente: input.cuentaCorriente ?? actual.cuentaCorriente,
    limiteCredito: input.limiteCredito === undefined ? actual.limiteCredito : input.limiteCredito,
    activo: input.activo ?? actual.activo,
  }).where(eq(clientes.id, id)).returning();
  return clienteDTO(c, await saldoCliente(id));
}

export type ListarClientesParams = { q?: string; conDeuda?: boolean; orden?: "saldo" | "nombre"; page?: number; pageSize?: number };

// RF-C1, RF-C6. Búsqueda por nombre o documento sin importar puntos ni guiones. conDeuda=true + totalAdeudado.
export async function listarClientes(user: AuthUser, p: ListarClientesParams) {
  const page = Math.max(1, p.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, p.pageSize ?? 20));
  const saldoExpr = sql<number>`COALESCE((SELECT SUM(CASE WHEN mc.tipo='debito' THEN mc.importe ELSE -mc.importe END) FROM movimientos_cuenta mc WHERE mc.cliente_id = clientes.id),0)`;

  const conds = [];
  if (p.q && p.q.trim()) {
    const q = `%${p.q.trim().toLowerCase()}%`;
    const qn = normDoc(p.q);
    conds.push(or(like(sql`lower(clientes.nombre)`, q), like(clientes.nroDoc, `%${p.q.trim()}%`), like(clientes.nroDocNorm, `%${qn}%`)));
  }
  if (p.conDeuda) conds.push(sql`${saldoExpr} > 0`);
  const where = conds.length ? and(...conds) : undefined;

  const orderBy = p.orden === "saldo" ? [desc(saldoExpr), asc(clientes.nombre)] : [asc(clientes.nombre)];

  const totalRows = await db.select({ total: sql<number>`count(*)` }).from(clientes).where(where);
  const total = Number(totalRows[0]?.total ?? 0);

  const rows = await db.select({ c: clientes, saldo: saldoExpr })
    .from(clientes).where(where).orderBy(...orderBy)
    .limit(pageSize).offset((page - 1) * pageSize);

  const data = rows.map((r) => clienteDTO(r.c, Number(r.saldo)));

  const base = { data, page, pageSize, total };
  if (p.conDeuda) {
    // totalAdeudado: suma de saldos positivos (RF-C6, 11.5)
    const debtRows = await db.select({ totalAdeudado: sql<number>`COALESCE(SUM(saldo),0)` })
      .from(sql`(SELECT ${saldoExpr} AS saldo FROM clientes ${where ? sql`WHERE ${where}` : sql``})`);
    return { ...base, totalAdeudado: Number(debtRows[0]?.totalAdeudado ?? 0) };
  }
  return base;
}

// RF-C3. Cliente + sus 6 últimas facturas.
export async function obtenerCliente(user: AuthUser, id: number) {
  const rows = await db.select().from(clientes).where(eq(clientes.id, id)).limit(1);
  const c = rows[0];
  if (!c) throw ApiError.noEncontrado("Cliente no encontrado.");
  const saldo = await saldoCliente(id);
  const ultimas = await db.select().from(facturas)
    .where(eq(facturas.clienteId, id)).orderBy(desc(facturas.fecha), desc(facturas.id)).limit(6);
  return {
    ...clienteDTO(c, saldo),
    ultimasFacturas: ultimas.map((f) => ({
      id: f.id, numeroFormateado: f.numeroFormateado, fecha: isoUtc(f.fecha), total: f.total,
      formaPago: f.formaPago, estado: f.estado,
    })),
  };
}

// RF-C4. Cuenta corriente cronológica con saldo acumulado. desde/hasta + saldoAnterior.
export async function cuentaCorriente(user: AuthUser, id: number, opts: { desde?: string; hasta?: string }) {
  const rows = await db.select().from(clientes).where(eq(clientes.id, id)).limit(1);
  const c = rows[0];
  if (!c) throw ApiError.noEncontrado("Cliente no encontrado.");
  const { arDayStartMs, arDayEndMs } = await import("../format");

  const desdeMs = opts.desde ? arDayStartMs(opts.desde) : null;
  const hastaMs = opts.hasta ? arDayEndMs(opts.hasta) : null;

  // saldoAnterior: lo acumulado hasta 'desde'
  let saldoAnterior = 0;
  if (desdeMs != null) {
    const prev = await db.select({
      s: sql<number>`COALESCE(SUM(CASE WHEN tipo='debito' THEN importe ELSE -importe END),0)`,
    }).from(movimientosCuenta)
      .where(and(eq(movimientosCuenta.clienteId, id), sql`${movimientosCuenta.fecha} < ${desdeMs}`));
    saldoAnterior = Number(prev[0]?.s ?? 0);
  }

  const conds = [eq(movimientosCuenta.clienteId, id)];
  if (desdeMs != null) conds.push(sql`${movimientosCuenta.fecha} >= ${desdeMs}`);
  if (hastaMs != null) conds.push(sql`${movimientosCuenta.fecha} <= ${hastaMs}`);

  const movs = await db.select().from(movimientosCuenta)
    .where(and(...conds)).orderBy(asc(movimientosCuenta.fecha), asc(movimientosCuenta.id));

  let saldo = saldoAnterior;
  const movimientos = movs.map((m) => {
    saldo += m.tipo === "debito" ? m.importe : -m.importe;
    return {
      fecha: isoUtc(m.fecha), tipo: m.tipo, importe: m.importe, descripcion: m.descripcion,
      facturaId: m.facturaId ?? null, pagoId: m.pagoId ?? null, saldo,
    };
  });

  const saldoTotal = await saldoCliente(id);
  return { cliente: { id: c.id, nombre: c.nombre }, saldoAnterior, movimientos, saldo: saldoTotal };
}
