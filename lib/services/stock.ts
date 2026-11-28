import { and, eq, sql } from "drizzle-orm";
import { productos, movimientosStock, type MovimientoStock } from "../db/schema";
import { ApiError } from "../api-error";
import type { DB } from "../db/types";

export type StockTx = DB | Parameters<Parameters<DB["transaction"]>[0]>[0];

export type MoverStockArgs = {
  productoId: number;
  tipo: "venta" | "anulacion" | "ingreso" | "egreso";
  cantidad: number; // CON SIGNO: negativo reduce, positivo aumenta
  motivo?: string | null;
  referenciaFacturaId?: number | null;
  usuarioId: number;
  fecha?: number;
};

// ÚNICA función que cambia la existencia de un producto (10.2).
// Actualiza con condición (WHERE existencia >= ?) y graba el movimiento en la misma transacción.
// La existencia nunca queda negativa (regla 1). La suma de movimientos == existencia (regla 2).
export async function moverStock(tx: StockTx, args: MoverStockArgs): Promise<MovimientoStock> {
  const { productoId, tipo, cantidad, motivo = null, referenciaFacturaId = null, usuarioId, fecha = Date.now() } = args;
  if (!Number.isInteger(cantidad) || cantidad === 0) throw ApiError.validacion("Cantidad inválida.");

  let updated;
  if (cantidad < 0) {
    // egreso / venta: condición atómica para concurrencia (regla 1; 11.6 pasos 3 y 8)
    const need = -cantidad;
    updated = await tx.update(productos)
      .set({ existencia: sql`${productos.existencia} + ${cantidad}` })
      .where(and(eq(productos.id, productoId), sql`${productos.existencia} >= ${need}`))
      .returning({ existencia: productos.existencia });
    if (updated.length === 0) {
      const cur = await tx.select({ existencia: productos.existencia }).from(productos).where(eq(productos.id, productoId)).limit(1);
      if (cur.length === 0) throw ApiError.noEncontrado("Producto no encontrado.");
      throw new ApiError(409, "STOCK_INSUFICIENTE", "No hay existencia suficiente.", [
        { productoId, solicitado: need, disponible: cur[0].existencia },
      ]);
    }
  } else {
    updated = await tx.update(productos)
      .set({ existencia: sql`${productos.existencia} + ${cantidad}` })
      .where(eq(productos.id, productoId))
      .returning({ existencia: productos.existencia });
    if (updated.length === 0) throw ApiError.noEncontrado("Producto no encontrado.");
  }

  const existenciaResultante = updated[0].existencia;
  const rows = await tx.insert(movimientosStock).values({
    productoId, tipo, cantidad, existenciaResultante, motivo,
    referenciaFacturaId, usuarioId, fecha, createdAt: Date.now(),
  }).returning();
  return rows[0];
}
