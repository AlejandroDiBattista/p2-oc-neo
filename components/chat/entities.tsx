"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { money, arDateTime } from "@/lib/format";
import { useEntity, upsertEntity, getEntity, ENTITY_EVENT, type EntityType } from "@/lib/entity-store";
import { useState, useEffect, type ReactNode } from "react";

function useSynced<T>(type: EntityType, id: string | number, value: T): T {
  // primera vez registra; luego lee del store sincronizado
  const stored = useEntity<T>(type, id, value);
  return stored ?? value;
}

function Field({ label, value }: { label: string; value: React.ReactNode }) { return <div className="flex justify-between gap-4 text-sm"><span className="text-muted-foreground">{label}</span><span className="text-right">{value}</span></div>; }

export function ProductoCard({ p }: { p: any }) {
  const v = useSynced("producto", p.id, p);
  return (<Card className="my-2"><CardHeader className="pb-2"><CardTitle className="text-sm">{v.codigo} · {v.descripcion}</CardTitle></CardHeader><CardContent className="space-y-1">
    <Field label="Categoría" value={v.categoria?.nombre ?? ""} /><Field label="Precio" value={money(v.precio)} /><Field label="Existencia" value={v.existencia} /><Field label="Stock mín." value={v.stockMinimo} />
    <div>{v.bajoMinimo ? <Badge variant="destructive">Bajo mínimo</Badge> : <Badge>OK</Badge>}{!v.activo ? <Badge variant="outline" className="ml-1">Inactivo</Badge> : null}</div>
  </CardContent></Card>);
}

export function ClienteCard({ c }: { c: any }) {
  const v = useSynced("cliente", c.id, c);
  return (<Card className="my-2"><CardHeader className="pb-2"><CardTitle className="text-sm">{v.nombre}</CardTitle></CardHeader><CardContent className="space-y-1">
    <Field label="Doc" value={v.tipoDoc + " " + v.nroDoc} /><Field label="Saldo" value={money(v.saldo)} /><Field label="Disponible" value={v.disponible == null ? "sin límite" : money(v.disponible)} /><Field label="Cuenta corriente" value={v.cuentaCorriente ? "Sí" : "No"} />{v.limiteCredito != null ? <Field label="Límite" value={money(v.limiteCredito)} /> : null}{v.domicilio ? <Field label="Domicilio" value={v.domicilio} /> : null}{v.telefono ? <Field label="Teléfono" value={v.telefono} /> : null}
  </CardContent></Card>);
}

export function FacturaCard({ f }: { f: any }) {
  const v = useSynced("factura", f.id, f);
  return (<Card className="my-2"><CardHeader className="pb-2"><CardTitle className="text-sm">Factura {v.numeroFormateado} <Badge variant={v.estado === "anulada" ? "destructive" : "default"}>{v.estado}</Badge></CardTitle></CardHeader><CardContent className="space-y-1">
    <Field label="Fecha" value={arDateTime(v.fecha ? new Date(v.fecha).getTime() : null)} /><Field label="Cliente" value={v.cliente?.nombre ?? "Consumidor final"} /><Field label="Vendedor" value={v.vendedor?.nombre ?? ""} /><Field label="Forma" value={v.pago?.forma ?? ""} /><Field label="Total" value={money(v.total)} />{v.saldoCliente != null ? <Field label="Saldo cliente" value={money(v.saldoCliente)} /> : null}
    {v.items?.length ? <details className="text-sm"><summary>{v.items.length} ítem(s)</summary>{v.items.map((i: any, k: number) => <div key={k} className="flex justify-between"><span>{i.cantidad}x {i.descripcion}</span><span>{money(i.subtotal)}</span></div>)}</details> : null}
    {v.estado === "anulada" && v.anulacion ? <div className="text-sm text-destructive">Anulada: {v.anulacion.motivo}</div> : null}
  </CardContent></Card>);
}

export function PagoCard({ p }: { p: any }) {
  const v = useSynced("pago", p.id, p);
  return (<Card className="my-2"><CardHeader className="pb-2"><CardTitle className="text-sm">Recibo {v.numeroRecibo}</CardTitle></CardHeader><CardContent className="space-y-1"><Field label="Cliente" value={v.cliente?.nombre ?? ""} /><Field label="Importe" value={money(v.importe)} /><Field label="Medio" value={v.medio} /><Field label="Saldo cliente" value={money(v.saldoCliente)} />{v.observacion ? <Field label="Obs." value={v.observacion} /> : null}</CardContent></Card>);
}

export function MovimientoStockCard({ m }: { m: any }) {
  const v = useSynced("movimiento_stock", m.id, m);
  return (<Card className="my-2"><CardContent className="space-y-1 pt-4"><div className="flex justify-between text-sm"><Badge>{v.tipo}</Badge><span>{arDateTime(v.fecha ? new Date(v.fecha).getTime() : null)}</span></div><Field label="Producto" value={v.producto?.codigo ?? ""} /><Field label="Cantidad" value={v.cantidad} /><Field label="Existencia resultante" value={v.existenciaResultante} />{v.motivo ? <Field label="Motivo" value={v.motivo} /> : null}{v.referencia?.numero ? <Field label="Factura" value={v.referencia.numero} /> : null}<Field label="Usuario" value={v.usuario?.nombre ?? ""} /></CardContent></Card>);
}

export function CategoriaCard({ c }: { c: any }) { return <Badge variant="outline">{c.nombre}</Badge>; }

export function UsuarioCard({ u }: { u: any }) { return (<Card className="my-2"><CardContent className="space-y-1 pt-4"><Field label="Nombre" value={u.nombre} /><Field label="Email" value={u.email} /><Field label="Rol" value={u.rol} /><Field label="Activo" value={u.activo ? "Sí" : "No"} /></CardContent></Card>); }

export function TableroCard({ t }: { t: any }) { return (<Card className="my-2"><CardHeader className="pb-2"><CardTitle className="text-sm">Tablero</CardTitle></CardHeader><CardContent className="grid grid-cols-2 gap-2 text-sm"><Field label="Ventas día" value={money(t.hoy?.importe ?? 0)} /><Field label="Ventas mes" value={money(t.mes?.importe ?? 0)} /><Field label="Facturas mes" value={t.mes?.cantidad ?? 0} /><Field label="Adeudado" value={money(t.cuentasCorrientes?.totalAdeudado ?? 0)} /><Field label="Bajo mínimo" value={t.bajoMinimo?.cantidad ?? 0} /></CardContent></Card>); }

const MUTATING = new Set(["crear_producto","actualizar_producto","registrar_movimiento_stock","crear_categoria","actualizar_categoria","crear_cliente","actualizar_cliente","registrar_pago","crear_factura","anular_factura","crear_usuario","actualizar_usuario","reset_password"]);

// Unwrap de MCP: el output llega como { content: [{ type: "text", text: JSON }] }.
export function unwrapMcp(out: any): any {
  if (out == null) return out;
  if (Array.isArray(out.content)) {
    const s = out.content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
    try { return JSON.parse(s); } catch { return s; }
  }
  return out;
}

// Registra entidades en el store sincronizado + devuelve info de mutación.
export function syncFromTool(toolName: string, outputRaw: any) {
  const output = unwrapMcp(outputRaw);
  const put = (type: EntityType, v: any) => { if (v && (v.id != null)) upsertEntity(type, v.id, v); };
  if (output == null) return MUTATING.has(toolName);
  if (Array.isArray(output)) { /* listas */ }
  if (toolName.includes("producto") || toolName === "listar_productos") { const arr = output.data ?? output; (Array.isArray(arr) ? arr : [arr]).forEach((x: any) => put("producto", x)); }
  if (toolName.includes("cliente") || toolName === "listar_clientes") { const arr = output.data ?? output; (Array.isArray(arr) ? arr : [arr]).forEach((x: any) => put("cliente", x)); }
  if (toolName === "crear_factura" || toolName === "obtener_factura" || toolName === "anular_factura") put("factura", output);
  if (toolName === "listar_facturas") (output.data ?? []).forEach((x: any) => put("factura", x));
  if (toolName === "registrar_pago" || toolName === "obtener_pago") put("pago", output);
  if (toolName === "registrar_movimiento_stock") put("movimiento_stock", output);
  if (toolName === "listar_movimientos_stock") (output.data ?? []).forEach((x: any) => put("movimiento_stock", x));
  if (toolName === "cuenta_corriente") { /* movimientos anidados */ }
  if (toolName === "tablero") upsertEntity("tablero", "main", output);
  return MUTATING.has(toolName);
}
export { ENTITY_EVENT };


// Entidad rica sincronizada: re-fetch REST + escucha 'entity-updated' + store; misma fuente que la interfaz.
export function SyncedEntity({ type, id, apiPath, render, fallback }: { type: EntityType; id: string | number; apiPath: string; render: (v: any) => ReactNode; fallback: any }) {
  const [v, setV] = useState<any>(() => getEntity(type, id) ?? fallback);
  const refresh = async () => { try { const r = await fetch(apiPath); if (r.ok) { const j = await r.json(); setV(j); upsertEntity(type, id, j); } } catch { /* mantener último estado */ } };
  useEffect(() => { setV(getEntity(type, id) ?? fallback); void refresh(); }, [id, apiPath]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const h = (ev: Event) => { const d = (ev as CustomEvent).detail; if (!d || (d.type === type && String(d.id) === String(id))) void refresh(); }; window.addEventListener(ENTITY_EVENT, h); return () => window.removeEventListener(ENTITY_EVENT, h); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // suscribir al store
  useEffect(() => { const cur = getEntity(type, id); if (cur) setV(cur); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{render(v)}</>;
}
