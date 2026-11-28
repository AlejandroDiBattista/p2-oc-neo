import { and, eq, desc, sql, asc } from "drizzle-orm";
import { db } from "../db";
import { movimientosStock, productos, usuarios, facturas } from "../db/schema";
import { ApiError } from "../api-error";
import { isoUtc, arDayStartMs, arDayEndMs } from "../format";
import type { AuthUser } from "../auth";

async function serialize(m: typeof movimientosStock.$inferSelect) {
  const p = await db.select({ codigo: productos.codigo }).from(productos).where(eq(productos.id, m.productoId)).limit(1);
  const u = await db.select({ nombre: usuarios.nombre }).from(usuarios).where(eq(usuarios.id, m.usuarioId)).limit(1);
  let referencia = null;
  if (m.referenciaFacturaId != null) {
    const f = await db.select({ numeroFormateado: facturas.numeroFormateado }).from(facturas).where(eq(facturas.id, m.referenciaFacturaId)).limit(1);
    referencia = { facturaId: m.referenciaFacturaId, numero: f[0]?.numeroFormateado ?? null };
  }
  return {
    id: m.id, producto: { id: m.productoId, codigo: p[0]?.codigo ?? "" }, tipo: m.tipo,
    cantidad: m.cantidad, existenciaResultante: m.existenciaResultante, motivo: m.motivo ?? null,
    referencia, usuario: { id: m.usuarioId, nombre: u[0]?.nombre ?? "" }, fecha: isoUtc(m.fecha),
  };
}

// RF-P6. Historial de un producto, del más nuevo al más viejo. Pagina.
export async function movimientosDeProducto(user: AuthUser, productoId: number, p: { page?: number; pageSize?: number }) {
  const prod = await db.select({ id: productos.id }).from(productos).where(eq(productos.id, productoId)).limit(1);
  if (!prod[0]) throw ApiError.noEncontrado("Producto no encontrado.");
  const page = Math.max(1, p.page ?? 1); const pageSize = Math.min(100, Math.max(1, p.pageSize ?? 20));
  const where = eq(movimientosStock.productoId, productoId);
  const total = Number((await db.select({ t: sql<number>`count(*)` }).from(movimientosStock).where(where))[0]?.t ?? 0);
  const rows = await db.select().from(movimientosStock).where(where).orderBy(desc(movimientosStock.fecha), desc(movimientosStock.id)).limit(pageSize).offset((page - 1) * pageSize);
  return { data: await Promise.all(rows.map(serialize)), page, pageSize, total };
}

// GET /api/movimientos-stock. Filtros productoId, tipo, desde, hasta. Pagina.
export async function listarMovimientosStock(user: AuthUser, p: { productoId?: number; tipo?: string; desde?: string; hasta?: string; page?: number; pageSize?: number }) {
  const page = Math.max(1, p.page ?? 1); const pageSize = Math.min(100, Math.max(1, p.pageSize ?? 20));
  const conds = [];
  if (p.productoId != null) conds.push(eq(movimientosStock.productoId, p.productoId));
  if (p.tipo) conds.push(eq(movimientosStock.tipo, p.tipo as never));
  if (p.desde) conds.push(sql`${movimientosStock.fecha} >= ${arDayStartMs(p.desde)}`);
  if (p.hasta) conds.push(sql`${movimientosStock.fecha} <= ${arDayEndMs(p.hasta)}`);
  const where = conds.length ? and(...conds) : undefined;
  const total = Number((await db.select({ t: sql<number>`count(*)` }).from(movimientosStock).where(where))[0]?.t ?? 0);
  const rows = await db.select().from(movimientosStock).where(where).orderBy(desc(movimientosStock.fecha), desc(movimientosStock.id)).limit(pageSize).offset((page - 1) * pageSize);
  return { data: await Promise.all(rows.map(serialize)), page, pageSize, total };
}
