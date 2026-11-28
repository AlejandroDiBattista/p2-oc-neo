"use client"; import { useState } from "react"; import { useRouter } from "next/navigation"; import { toast } from "sonner"; import Link from "next/link";
import { Button } from "@/components/ui/button"; import { Input } from "@/components/ui/input"; import { Label } from "@/components/ui/label"; import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pagoSchema } from "@/lib/schemas"; import { registrarPagoAction } from "@/app/actions"; import { money } from "@/lib/format";
export function RegistrarPago({clienteId,saldo,habilitada}:{clienteId:number;saldo:number;habilitada:boolean}){ const router=useRouter(); const [importe,setImporte]=useState(""); const [medio,setMedio]=useState("efectivo"); const [observacion,setObservacion]=useState(""); const [saving,setSaving]=useState(false); const [recibo,setRecibo]=useState<any>(null);
  async function onSubmit(e:React.FormEvent){ e.preventDefault(); setSaving(true);
    const payload={importe:Math.round((Number(importe)||0)*100),medio,observacion:observacion||undefined}; const parsed=pagoSchema.safeParse(payload); if(!parsed.success){toast.error(parsed.error.issues[0]?.message??"Revisá los datos.");setSaving(false);return;}
    const r=await registrarPagoAction({clienteId,data:parsed.data}); setSaving(false); if(!r.ok){toast.error(r.error.message);return;} toast.success("Pago registrado: "+(r.data as any).numeroRecibo); setRecibo(r.data); setImporte(""); setObservacion(""); router.refresh(); }
  return (<div className="space-y-3"><form onSubmit={onSubmit} className="max-w-md space-y-3 rounded-md border p-3">
    <p className="text-sm text-muted-foreground">Saldo actual {money(saldo)}</p>
    <div className="space-y-1"><Label>Importe ($)</Label><Input type="number" min={0} step="0.01" value={importe} onChange={(e)=>setImporte(e.target.value)} disabled={!habilitada||saldo<=0}/></div>
    <div className="space-y-1"><Label>Medio</Label><Select value={medio} onValueChange={setMedio}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="efectivo">Efectivo</SelectItem><SelectItem value="transferencia">Transferencia</SelectItem><SelectItem value="tarjeta_debito">Tarjeta débito</SelectItem></SelectContent></Select></div>
    <div className="space-y-1"><Label>Observación</Label><Input value={observacion} onChange={(e)=>setObservacion(e.target.value)}/></div>
    <Button type="submit" disabled={saving||!habilitada||saldo<=0}>Registrar pago</Button>
    {!habilitada?<p className="text-sm text-muted-foreground">Cuenta corriente no habilitada.</p>:null}{saldo<=0?<p className="text-sm text-muted-foreground">Sin deuda.</p>:null}
  </form>
  {recibo?<p className="text-sm">Recibo <Link className="underline" href={"/clientes/recibos/"+recibo.id}>{recibo.numeroRecibo}</Link></p>:null}</div>); }
