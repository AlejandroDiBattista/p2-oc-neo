import { sql, eq, and, gte, lte, desc } from "drizzle-orm";
import { db } from "../db";
import { facturas, facturaItems, productos, movimientosCuenta } from "../db/schema";
import type { AuthUser } from "../auth";

const AR = -3 * 60 * 60 * 1000;
function arDayKey(ms: number): string { return new Date(ms + AR).toISOString().slice(0, 10); }
function dayStartMs(key: string): number { return Date.parse(key + "T00:00:00-03:00"); }
function dayEndMs(key: string): number { return Date.parse(key + "T23:59:59.999-03:00"); }
function addDaysKey(key: string, n: number): string { const d = new Date(key + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

// RF-T1..RF-T3, sección 11.7. Solo facturas emitidas; día y mes en hora de Argentina.
export async function tablero(user: AuthUser) {
  const now = Date.now();
  const hoyKey = arDayKey(now);
  const mesKey = hoyKey.slice(0, 7);
  const hoyIni = dayStartMs(hoyKey); const hoyFin = dayEndMs(hoyKey);
  // inicio del mes en AR
  const mesIniKey = mesKey + "-01";
  const mesIni = dayStartMs(mesIniKey);

  const emitida = eq(facturas.estado, "emitida");

  // hoy
  const hoyRows = await db.select({ c: sql<number>`count(*)`, s: sql<number>`COALESCE(SUM(${facturas.total}),0)` })
    .from(facturas).where(and(emitida, gte(facturas.fecha, hoyIni), lte(facturas.fecha, hoyFin)));
  // mes
  const mesRows = await db.select({ c: sql<number>`count(*)`, s: sql<number>`COALESCE(SUM(${facturas.total}),0)` })
    .from(facturas).where(and(emitida, gte(facturas.fecha, mesIni)));
  const mesCantidad = Number(mesRows[0]?.c ?? 0); const mesImporte = Number(mesRows[0]?.s ?? 0);

  // cuentas corrientes
  const saldoExpr = sql<number>`COALESCE(SUM(CASE WHEN tipo='debito' THEN importe ELSE -importe END),0)`;
  const saldos = await db.select({ saldo: saldoExpr }).from(movimientosCuenta).groupBy(movimientosCuenta.clienteId);
  const conSaldo = saldos.filter((x) => Number(x.saldo) > 0);
  const totalAdeudado = conSaldo.reduce((a, b) => a + Number(b.saldo), 0);

  // bajo minimo
  const bajoMin = await db.select({ t: sql<number>`count(*)` }).from(productos).where(and(eq(productos.activo, true), sql`${productos.existencia} <= ${productos.stockMinimo}`));

  // ventas diarias ultimos 30 dias (AR), 30 elementos del mas viejo a hoy
  const porDia = new Map<string, number>();
  const ventasStartKey = addDaysKey(hoyKey, -29);
  const ventas = await db.select({ fecha: facturas.fecha, total: facturas.total }).from(facturas).where(and(emitida, gte(facturas.fecha, dayStartMs(ventasStartKey))));
  for (const v of ventas) { const k = arDayKey(v.fecha); porDia.set(k, (porDia.get(k) ?? 0) + v.total); }
  const ventasDiarias = [];
  for (let i = 29; i >= 0; i--) { const k = addDaysKey(hoyKey, -i); ventasDiarias.push({ fecha: k, importe: porDia.get(k) ?? 0 }); }

  // por forma de pago del mes
  const formas = await db.select({ forma: facturas.formaPago, s: sql<number>`COALESCE(SUM(${facturas.total}),0)` })
    .from(facturas).where(and(emitida, gte(facturas.fecha, mesIni))).groupBy(facturas.formaPago);
  const porFormaDePago = ["contado", "tarjeta", "cuenta_corriente"].map((forma) => {
    const found = formas.find((f) => f.forma === forma); return { forma, importe: Number(found?.s ?? 0) };
  });

  // mas vendidos del mes (5, por unidades)
  const mas = await db.select({
    productoId: facturaItems.productoId, unidades: sql<number>`SUM(${facturaItems.cantidad})`, importe: sql<number>`SUM(${facturaItems.subtotal})`,
    codigo: productos.codigo, descripcion: productos.descripcion,
  }).from(facturaItems).innerJoin(facturas, eq(facturas.id, facturaItems.facturaId)).innerJoin(productos, eq(productos.id, facturaItems.productoId))
    .where(and(eq(facturas.estado, "emitida"), gte(facturas.fecha, mesIni)))
    .groupBy(facturaItems.productoId).orderBy(desc(sql`SUM(${facturaItems.cantidad})`)).limit(5);

  return {
    hoy: { cantidad: Number(hoyRows[0]?.c ?? 0), importe: Number(hoyRows[0]?.s ?? 0) },
    mes: { cantidad: mesCantidad, importe: mesImporte, ticketPromedio: mesCantidad > 0 ? Math.round(mesImporte / mesCantidad) : 0 },
    cuentasCorrientes: { totalAdeudado, clientesConSaldo: conSaldo.length },
    bajoMinimo: { cantidad: Number(bajoMin[0]?.t ?? 0) },
    ventasDiarias,
    porFormaDePago,
    masVendidos: mas.map((m) => ({ productoId: m.productoId, codigo: m.codigo, descripcion: m.descripcion, unidades: Number(m.unidades), importe: Number(m.importe) })),
  };
}
