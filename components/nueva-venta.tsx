"use client";
import { useState, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { money } from "@/lib/format";

type Prod = { id: number; codigo: string; descripcion: string; precio: number; existencia: number };
type Cliente = { id: number; nombre: string; nroDoc: string; tipoDoc: string; cuentaCorriente: boolean; limiteCredito: number | null; saldo: number; disponible: number | null };
type Item = { productoId: number; codigo: string; descripcion: string; precioUnitario: number; cantidad: number; existencia: number };
type Forma = "contado" | "tarjeta" | "cuenta_corriente";

export function NuevaVenta() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [cliente, setCliente] = useState<Cliente | null>(null); // null = consumidor final
  const [forma, setForma] = useState<Forma>("contado");
  const [montoRecibido, setMontoRecibido] = useState("");
  const [tarjeta, setTarjeta] = useState({ tipo: "credito" as "debito" | "credito", marca: "", ultimos4: "" });
  const [submitting, setSubmitting] = useState(false);

  // búsqueda producto
  const [qProd, setQProd] = useState(""); const [prodResults, setProdResults] = useState<Prod[]>([]);
  const prodRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(async () => { if (qProd.trim().length < 1) { setProdResults([]); return; } const r = await fetch("/api/productos?pageSize=8&q=" + encodeURIComponent(qProd)); const j = await r.json(); setProdResults(j.data ?? []); }, 200); return () => clearTimeout(t); }, [qProd]);

  // búsqueda cliente
  const [qCli, setQCli] = useState(""); const [cliResults, setCliResults] = useState<Cliente[]>([]);
  useEffect(() => { const t = setTimeout(async () => { if (qCli.trim().length < 1) { setCliResults([]); return; } const r = await fetch("/api/clientes?pageSize=8&q=" + encodeURIComponent(qCli)); const j = await r.json(); setCliResults(j.data ?? []); }, 200); return () => clearTimeout(t); }, [qCli]);

  // alta rápida cliente
  const [addOpen, setAddOpen] = useState(false); const [nuevo, setNuevo] = useState({ tipoDoc: "DNI", nroDoc: "", nombre: "", cuentaCorriente: false });

  const total = useMemo(() => items.reduce((a, i) => a + i.precioUnitario * i.cantidad, 0), [items]);
  const vuelto = forma === "contado" ? Math.max(0, (Number(montoRecibido) || 0) * 100 - total) : 0;

  function agregarProducto(p: Prod) {
    setItems((cur) => {
      const idx = cur.findIndex((i) => i.productoId === p.id);
      if (idx >= 0) { const copia = [...cur]; const disponible = copia[idx].existencia; const nueva = copia[idx].cantidad + 1; copia[idx] = { ...copia[idx], cantidad: Math.min(nueva, disponible) }; return copia; }
      return [...cur, { productoId: p.id, codigo: p.codigo, descripcion: p.descripcion, precioUnitario: p.precio, cantidad: 1, existencia: p.existencia }];
    });
    setQProd(""); setProdResults([]); prodRef.current?.focus();
  }
  function setCantidad(idx: number, cantidad: number) { setItems((cur) => { const c = [...cur]; const max = c[idx].existencia; c[idx] = { ...c[idx], cantidad: Math.max(1, Math.min(cantidad || 1, max)) }; return c; }); }
  function quitar(idx: number) { setItems((cur) => cur.filter((_, i) => i !== idx)); }

  async function crearClienteRapido() {
    const res = await fetch("/api/clientes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(nuevo) });
    const b = await res.json();
    if (!res.ok) { toast.error(b?.error?.message ?? "No se pudo crear el cliente."); return; }
    setCliente(b); setAddOpen(false); setQCli(""); toast.success("Cliente creado.");
  }

  async function confirmar() {
    if (items.length === 0) { toast.error("Agregá al menos un ítem."); return; }
    let pago: Record<string, unknown>;
    if (forma === "contado") pago = { forma: "contado", ...(montoRecibido ? { montoRecibido: Math.round((Number(montoRecibido) || 0) * 100) } : {}) };
    else if (forma === "tarjeta") {
      if (!tarjeta.marca || tarjeta.ultimos4.length !== 4) { toast.error("Completá marca y últimos 4 dígitos."); return; }
      pago = { forma: "tarjeta", tarjeta: { tipo: tarjeta.tipo, marca: tarjeta.marca, ultimos4: tarjeta.ultimos4 } };
    } else pago = { forma: "cuenta_corriente" };
    if (forma === "cuenta_corriente" && !cliente) { toast.error("Cuenta corriente requiere cliente registrado."); return; }

    setSubmitting(true);
    const res = await fetch("/api/facturas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clienteId: cliente?.id ?? null, items: items.map((i) => ({ productoId: i.productoId, cantidad: i.cantidad })), pago }) });
    setSubmitting(false);
    const b = await res.json();
    if (!res.ok) { toast.error(b?.error?.message ?? "No se pudo confirmar."); return; }
    toast.success("Factura " + b.numeroFormateado + " emitida.");
    router.push("/ventas/" + b.id); router.refresh();
  }

  return (<div className="grid gap-4 lg:grid-cols-3">
    <div className="space-y-4 lg:col-span-2">
      {/* Comprador */}
      <Card><CardHeader><CardTitle className="text-base">Comprador</CardTitle></CardHeader><CardContent className="space-y-2">
        {cliente ? (<div className="flex items-center justify-between rounded-md border p-2 text-sm"><span><Badge>{cliente.tipoDoc}</Badge> {cliente.nombre} · {cliente.nroDoc}{cliente.cuentaCorriente ? " · cuenta corriente" : ""}</span><Button variant="ghost" size="sm" onClick={() => setCliente(null)}>Quitar</Button></div>) : (<p className="text-sm text-muted-foreground">Consumidor final</p>)}
        <div className="flex gap-2"><Input placeholder="Buscar cliente por nombre o documento…" value={qCli} onChange={(e) => setQCli(e.target.value)} /><Button variant="outline" onClick={() => setAddOpen(true)}>+ Nuevo</Button>{cliente ? null : null}</div>
        {cliResults.length > 0 && <div className="rounded-md border"><ul>{cliResults.map((c) => <li key={c.id}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-accent" onClick={() => { setCliente(c); setQCli(""); setCliResults([]); }}>{c.nombre} · {c.nroDoc}</button></li>)}</ul></div>}
      </CardContent></Card>

      {/* Ítems */}
      <Card><CardHeader><CardTitle className="text-base">Ítems</CardTitle></CardHeader><CardContent className="space-y-2">
        <Input ref={prodRef} placeholder="Buscar producto por código o descripción (Enter agrega)…" value={qProd} onChange={(e) => setQProd(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && prodResults[0]) { e.preventDefault(); agregarProducto(prodResults[0]); } }} />
        {prodResults.length > 0 && <div className="rounded-md border"><ul>{prodResults.map((p) => <li key={p.id}><button type="button" className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-accent" onClick={() => agregarProducto(p)}><span>{p.codigo} · {p.descripcion}</span><span className="text-muted-foreground">{money(p.precio)} · disp. {p.existencia}</span></button></li>)}</ul></div>}
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Producto</th><th className="p-2">Cant.</th><th className="p-2">Precio</th><th className="p-2">Subtotal</th><th className="p-2">Disp.</th><th></th></tr></thead>
          <tbody>{items.length === 0 ? <tr><td colSpan={6} className="p-3 text-center text-muted-foreground">Sin ítems.</td></tr> : items.map((i, idx) => <tr key={i.productoId} className="border-b"><td className="p-2">{i.codigo} · {i.descripcion}</td><td className="p-2"><Input type="number" min={1} max={i.existencia} className="w-20" value={i.cantidad} onChange={(e) => setCantidad(idx, parseInt(e.target.value || "1", 10))} /></td><td className="p-2">{money(i.precioUnitario)}</td><td className="p-2">{money(i.precioUnitario * i.cantidad)}</td><td className="p-2 text-muted-foreground">{i.existencia}</td><td className="p-2"><Button variant="ghost" size="sm" onClick={() => quitar(idx)}>Quitar</Button></td></tr>)}</tbody></table></div>
      </CardContent></Card>
    </div>

    {/* Pago */}
    <div className="space-y-4"><Card><CardHeader><CardTitle className="text-base">Forma de pago</CardTitle></CardHeader><CardContent className="space-y-3">
      <div className="text-3xl font-semibold">{money(total)}</div>
      <Select value={forma} onValueChange={(v) => setForma(v as Forma)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
        <SelectItem value="contado">Contado</SelectItem><SelectItem value="tarjeta">Tarjeta</SelectItem><SelectItem value="cuenta_corriente" disabled={!cliente?.cuentaCorriente}>Cuenta corriente</SelectItem>
      </SelectContent></Select>
      {forma === "contado" && <div className="space-y-1"><Label>Monto recibido</Label><Input type="number" min={0} step="0.01" value={montoRecibido} onChange={(e) => setMontoRecibido(e.target.value)} placeholder={(total / 100).toFixed(2)} /><div className="text-sm text-muted-foreground">Vuelto: {money(vuelto)}</div></div>}
      {forma === "tarjeta" && <div className="space-y-2">
        <div className="space-y-1"><Label>Tipo</Label><Select value={tarjeta.tipo} onValueChange={(v) => setTarjeta({ ...tarjeta, tipo: v as "debito" | "credito" })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="debito">Débito</SelectItem><SelectItem value="credito">Crédito</SelectItem></SelectContent></Select></div>
        <div className="space-y-1"><Label>Marca</Label><Input value={tarjeta.marca} onChange={(e) => setTarjeta({ ...tarjeta, marca: e.target.value })} placeholder="Visa, Mastercard…" /></div>
        <div className="space-y-1"><Label>Últimos 4 dígitos</Label><Input maxLength={4} value={tarjeta.ultimos4} onChange={(e) => setTarjeta({ ...tarjeta, ultimos4: e.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder="1234" /></div>
      </div>}
      {forma === "cuenta_corriente" && cliente && <p className="text-sm text-muted-foreground">Saldo actual {money(cliente.saldo)} · disponible {cliente.disponible == null ? "sin límite" : money(cliente.disponible)}</p>}
      <Button className="w-full" size="lg" onClick={confirmar} disabled={submitting || items.length === 0}>{submitting ? "Confirmando…" : "Confirmar venta"}</Button>
    </CardContent></Card></div>

    {/* alta rápida */}
    <Dialog open={addOpen} onOpenChange={setAddOpen}><DialogContent><DialogHeader><DialogTitle>Nuevo cliente</DialogTitle></DialogHeader>
      <div className="space-y-2">
        <div className="space-y-1"><Label>Tipo doc.</Label><Select value={nuevo.tipoDoc} onValueChange={(v) => setNuevo({ ...nuevo, tipoDoc: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="DNI">DNI</SelectItem><SelectItem value="CUIT">CUIT</SelectItem></SelectContent></Select></div>
        <div className="space-y-1"><Label>Número</Label><Input value={nuevo.nroDoc} onChange={(e) => setNuevo({ ...nuevo, nroDoc: e.target.value })} /></div>
        <div className="space-y-1"><Label>Nombre</Label><Input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></div>
      </div>
      <DialogFooter><Button variant="outline" onClick={() => setAddOpen(false)}>Cancelar</Button><Button onClick={crearClienteRapido}>Crear</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>);
}
