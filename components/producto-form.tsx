"use client";
import { useState } from "react"; import { useRouter } from "next/navigation"; import { toast } from "sonner";
import { Button } from "@/components/ui/button"; import { Input } from "@/components/ui/input"; import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { productoCreateSchema, productoUpdateSchema } from "@/lib/schemas";

type Cat = { id: number; nombre: string };
type Init = { id?: number; codigo?: string; descripcion?: string; categoriaId?: number; precio?: number; stockMinimo?: number; stockInicial?: number };
export function ProductoForm({ categorias, init, editar }: { categorias: Cat[]; init?: Init; editar?: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState({ codigo: init?.codigo ?? "", descripcion: init?.descripcion ?? "", categoriaId: String(init?.categoriaId ?? categorias[0]?.id ?? ""), precio: init?.precio != null ? (init.precio / 100).toFixed(2) : "", stockMinimo: String(init?.stockMinimo ?? 0), stockInicial: "0" });
  const [errors, setErrors] = useState<Record<string, string>>({}); const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setErrors({});
    // mismas reglas Zod que el servidor (10.4); precio se ingresa en pesos, se guarda en centavos (regla 10)
    const payload = { codigo: form.codigo, descripcion: form.descripcion, categoriaId: Number(form.categoriaId), precio: Math.round((Number(form.precio) || 0) * 100), stockMinimo: Number(form.stockMinimo) || 0, ...(editar ? {} : { stockInicial: Number(form.stockInicial) || 0 }) };
    const schema = editar ? productoUpdateSchema : productoCreateSchema;
    const parsed = schema.safeParse(editar ? payload : payload);
    if (!parsed.success) { const errs: Record<string, string> = {}; for (const i of parsed.error.issues) errs[i.path.join(".") || "root"] = i.message; setErrors(errs); setSaving(false); return; }
    const url = editar ? "/api/productos/" + init!.id : "/api/productos"; const method = editar ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
    const b = await res.json(); setSaving(false);
    if (!res.ok) { const errs: Record<string, string> = {}; if (Array.isArray(b?.error?.details)) for (const d of b.error.details) errs[d.campo] = d.mensaje; setErrors(errs); toast.error(b?.error?.message ?? "Error."); return; }
    toast.success(editar ? "Producto actualizado." : "Producto creado."); router.push("/productos"); router.refresh();
  }

  return (<form onSubmit={onSubmit} className="max-w-lg space-y-3">
    <div className="space-y-1"><Label>Código</Label><Input value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} />{errors.codigo ? <p className="text-sm text-destructive">{errors.codigo}</p> : null}</div>
    <div className="space-y-1"><Label>Descripción</Label><Input value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />{errors.descripcion ? <p className="text-sm text-destructive">{errors.descripcion}</p> : null}</div>
    <div className="space-y-1"><Label>Categoría</Label><Select value={form.categoriaId} onValueChange={(v) => setForm({ ...form, categoriaId: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{categorias.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>)}</SelectContent></Select>{errors.categoriaId ? <p className="text-sm text-destructive">{errors.categoriaId}</p> : null}</div>
    <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>Precio ($)</Label><Input type="number" min={0} step="0.01" value={form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} />{errors.precio ? <p className="text-sm text-destructive">{errors.precio}</p> : null}</div><div className="space-y-1"><Label>Stock mínimo</Label><Input type="number" min={0} value={form.stockMinimo} onChange={(e) => setForm({ ...form, stockMinimo: e.target.value })} /></div></div>
    {!editar ? <div className="space-y-1"><Label>Stock inicial (se carga como ingreso)</Label><Input type="number" min={0} value={form.stockInicial} onChange={(e) => setForm({ ...form, stockInicial: e.target.value })} /></div> : null}
    <Button type="submit" disabled={saving}>{saving ? "Guardando…" : editar ? "Guardar" : "Crear producto"}</Button>
  </form>);
}
