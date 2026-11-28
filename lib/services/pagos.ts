import { eq, sql } from "drizzle-orm";
import { db } from "../db";
import { clientes, pagos, movimientosCuenta, usuarios, type Pago } from "../db/schema";
import { ApiError } from "../api-error";
import { validate } from "../http";
import { pagoSchema } from "../schemas";
import { isoUtc, numeroRecibo } from "../format";
import { saldoCliente } from "./clientes";
import type { AuthUser } from "../auth";

const PUNTO_VENTA = () => Number(process.env.PUNTO_VENTA ?? 1) || 1;

export function pagoDTO(p: Pago, clienteNombre: string, usuarioNombre: string, saldoClienteValor: number) {
  return {
    id: p.id,
    numeroRecibo: p.numeroRecibo,
    fecha: isoUtc(p.fecha),
    cliente: { id: p.clienteId, nombre: clienteNombre },
    importe: p.importe,
    medio: p.medio,
    observacion: p.observacion ?? null,
    usuario: { id: p.usuarioId, nombre: usuarioNombre },
    saldoCliente: saldoClienteValor,
  };
}

// RF-C5. Registra un pago a cuenta: pago + credito en una sola transaccion (11.5).
// Regla 8: un pago no supera la deuda; no se admiten saldos a favor. 422 CUENTA_CORRIENTE_NO_HABILITADA.
export async function registrarPago(user: AuthUser, clienteId: number, data: unknown, opts?: { fecha?: number }) {
  const input = validate(pagoSchema, data); // 1. valida esquema
  const pv = PUNTO_VENTA();
  return db.transaction(async (tx) => {
    const crows = await tx.select().from(clientes).where(eq(clientes.id, clienteId)).limit(1);
    const cliente = crows[0];
    if (!cliente) throw ApiError.noEncontrado("Cliente no encontrado.");
    if (!cliente.activo) throw new ApiError(422, "CUENTA_CORRIENTE_NO_HABILITADA", "El cliente no esta activo.");
    if (!cliente.cuentaCorriente) throw new ApiError(422, "CUENTA_CORRIENTE_NO_HABILITADA", "El cliente no tiene cuenta corriente habilitada.");
    const saldo = await saldoCliente(clienteId, tx as unknown as typeof db);
    if (input.importe > saldo) throw new ApiError(422, "PAGO_SUPERA_DEUDA", "El pago no puede superar la deuda.", { saldo, importe: input.importe });
    const numRows = await tx.select({ n: sql<number>`COALESCE(MAX(numero),0)+1` }).from(pagos);
    const numero = Number(numRows[0]?.n ?? 1);
    const fecha = opts?.fecha ?? Date.now();
    const [pago] = await tx.insert(pagos).values({
      numero, numeroRecibo: numeroRecibo(pv, numero), puntoVenta: pv, fecha,
      importe: input.importe, medio: input.medio, observacion: input.observacion ?? null,
      clienteId, usuarioId: user.id, createdAt: fecha,
    }).returning();
    await tx.insert(movimientosCuenta).values({
      clienteId, tipo: "credito", importe: input.importe, fecha,
      descripcion: "Recibo " + pago.numeroRecibo, facturaId: null, pagoId: pago.id, createdAt: fecha,
    });
    const saldoNuevo = saldo - input.importe;
    const u = await tx.select({ nombre: usuarios.nombre }).from(usuarios).where(eq(usuarios.id, user.id)).limit(1);
    return pagoDTO(pago, cliente.nombre, u[0]?.nombre ?? user.nombre, saldoNuevo);
  });
}

// GET /api/pagos/{id}: mismo objeto para reimprimir el recibo (11.5).
export async function obtenerPago(user: AuthUser, id: number) {
  const rows = await db.select().from(pagos).where(eq(pagos.id, id)).limit(1);
  const p = rows[0];
  if (!p) throw ApiError.noEncontrado("Pago no encontrado.");
  const c = await db.select({ nombre: clientes.nombre }).from(clientes).where(eq(clientes.id, p.clienteId)).limit(1);
  const u = await db.select({ nombre: usuarios.nombre }).from(usuarios).where(eq(usuarios.id, p.usuarioId)).limit(1);
  const saldo = await saldoCliente(p.clienteId);
  return pagoDTO(p, c[0]?.nombre ?? "", u[0]?.nombre ?? "", saldo);
}
