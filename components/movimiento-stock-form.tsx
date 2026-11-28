"use client";
import { useState } from "react"; import { useRouter } from "next/navigation"; import { toast } from "sonner";
import { Button } from "@/components/ui/button"; import { Input } from "@/components/ui/input"; import { Label } from "@/components/ui/label"; import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { movimientoStockSchema, MOTIVO_INGRESO, MOTIVO_EGRESO } from "@/lib/schemas"; import { movimientoStockAction } from "@/app/actions";
export function MovimientoStockForm({ productoId }: { productoId: number }) {
  const router=useRouter(); const [tipo,setTipo]=useState<"ingreso"|"egreso">("ingreso"); const [cantidad,setCantidad]=useState("1"); const [motivo,setMotivo]=useState<string>(MOTIVO_INGRESO[0]); const [observacion,setObservacion]=useState(""); const [saving,setSaving]=useState(false);
  const motivos = tipo==="ingreso" ? MOTIVO_INGRESO : MOTIVO_EGRESO;
  async function onSubmit(e:React.FormEvent){ e.preventDefault(); setSaving(true);
    const payload={tipo,cantidad:Number(cantidad),motivo,observacion:observacion||undefined};
    const parsed=movimientoStockSchema.safeParse(payload); if(!parsed.success){toast.error(parsed.error.issues[0]?.message??"Revisá los datos.");setSaving(false);return;}
    const r=await movimientoStockAction({productoId,data:parsed.data}); setSaving(false); if(!r.ok){toast.error(r.error.message);return;} toast.success("Movimiento registrado."); setCantidad("1"); setObservacion(""); router.refresh(); }
  return (<form onSubmit={onSubmit} className="space-y-2 rounded-md border p-3">
    <div className="grid grid-cols-2 gap-2"><div className="space-y-1"><Label>Tipo</Label><Select value={tipo} onValueChange={(v)=>{const t=v as "ingreso"|"egreso";setTipo(t);setMotivo((t==="ingreso"?MOTIVO_INGRESO:MOTIVO_EGRESO)[0]);}}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="ingreso">Ingreso</SelectItem><SelectItem value="egreso">Egreso</SelectItem></SelectContent></Select></div><div className="space-y-1"><Label>Cantidad</Label><Input type="number" min={1} value={cantidad} onChange={(e)=>setCantidad(e.target.value)}/></div></div>
    <div className="space-y-1"><Label>Motivo</Label><Select value={motivo} onValueChange={setMotivo}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{motivos.map((m)=><SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select></div>
    <div className="space-y-1"><Label>Observación</Label><Input value={observacion} onChange={(e)=>setObservacion(e.target.value)}/></div>
    <Button type="submit" size="sm" disabled={saving}>Registrar {tipo}</Button>
  </form>);
}
