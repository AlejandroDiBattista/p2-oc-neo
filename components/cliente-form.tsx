"use client"; import { useState } from "react"; import { useRouter } from "next/navigation"; import { toast } from "sonner";
import { Button } from "@/components/ui/button"; import { Input } from "@/components/ui/input"; import { Label } from "@/components/ui/label"; import { Switch } from "@/components/ui/switch"; import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { clienteCreateSchema } from "@/lib/schemas";
type Init={id?:number;tipoDoc?:string;nroDoc?:string;nombre?:string;domicilio?:string;telefono?:string;email?:string;cuentaCorriente?:boolean;limiteCredito?:number|null};
export function ClienteForm({init,editar,onCreated}:{init?:Init;editar?:boolean;onCreated?:(c:unknown)=>void}){ const router=useRouter();
  const [f,setF]=useState({tipoDoc:init?.tipoDoc??"DNI",nroDoc:init?.nroDoc??"",nombre:init?.nombre??"",domicilio:init?.domicilio??"",telefono:init?.telefono??"",email:init?.email??"",cuentaCorriente:init?.cuentaCorriente??false,limiteCredito:init?.limiteCredito!=null?(init.limiteCredito/100).toFixed(2):""});
  const [errors,setErrors]=useState<Record<string,string>>({}); const [saving,setSaving]=useState(false);
  async function onSubmit(e:React.FormEvent){ e.preventDefault(); setSaving(true); setErrors({});
    const payload={tipoDoc:f.tipoDoc,nroDoc:f.nroDoc,nombre:f.nombre,domicilio:f.domicilio||undefined,telefono:f.telefono||undefined,email:f.email||undefined,cuentaCorriente:f.cuentaCorriente,limiteCredito:f.limiteCredito?Math.round(Number(f.limiteCredito)*100):null};
    const parsed=clienteCreateSchema.safeParse(payload); if(!parsed.success){const errs:Record<string,string>={};for(const i of parsed.error.issues)errs[i.path.join(".")||"root"]=i.message;setErrors(errs);setSaving(false);return;}
    const url=editar?"/api/clientes/"+init!.id:"/api/clientes"; const method=editar?"PATCH":"POST";
    const res=await fetch(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(parsed.data)}); const b=await res.json(); setSaving(false);
    if(!res.ok){const errs:Record<string,string>={};if(Array.isArray(b?.error?.details))for(const d of b.error.details)errs[d.campo]=d.mensaje;setErrors(errs);toast.error(b?.error?.message??"Error.");return;}
    toast.success(editar?"Cliente actualizado.":"Cliente creado."); if(onCreated)onCreated(b); else {router.push("/clientes");router.refresh();} }
  return (<form onSubmit={onSubmit} className="max-w-lg space-y-3">
    <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>Tipo doc.</Label><Select value={f.tipoDoc} onValueChange={(v)=>setF({...f,tipoDoc:v})}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="DNI">DNI</SelectItem><SelectItem value="CUIT">CUIT</SelectItem></SelectContent></Select></div><div className="space-y-1"><Label>Número</Label><Input value={f.nroDoc} onChange={(e)=>setF({...f,nroDoc:e.target.value})}/>{errors.nroDoc?<p className="text-sm text-destructive">{errors.nroDoc}</p>:null}</div></div>
    <div className="space-y-1"><Label>Nombre / razón social</Label><Input value={f.nombre} onChange={(e)=>setF({...f,nombre:e.target.value})}/>{errors.nombre?<p className="text-sm text-destructive">{errors.nombre}</p>:null}</div>
    <div className="space-y-1"><Label>Domicilio</Label><Input value={f.domicilio} onChange={(e)=>setF({...f,domicilio:e.target.value})}/></div>
    <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>Teléfono</Label><Input value={f.telefono} onChange={(e)=>setF({...f,telefono:e.target.value})}/></div><div className="space-y-1"><Label>Email</Label><Input value={f.email} onChange={(e)=>setF({...f,email:e.target.value})}/>{errors.email?<p className="text-sm text-destructive">{errors.email}</p>:null}</div></div>
    <div className="flex items-center justify-between rounded-md border p-3"><Label>Cuenta corriente habilitada</Label><Switch checked={f.cuentaCorriente} onCheckedChange={(v)=>setF({...f,cuentaCorriente:v})}/></div>
    {f.cuentaCorriente?<div className="space-y-1"><Label>Límite de crédito ($, vacío = sin límite)</Label><Input type="number" min={0} step="0.01" value={f.limiteCredito} onChange={(e)=>setF({...f,limiteCredito:e.target.value})}/></div>:null}
    <Button type="submit" disabled={saving}>{saving?"Guardando…":editar?"Guardar":"Crear cliente"}</Button>
  </form>); }
