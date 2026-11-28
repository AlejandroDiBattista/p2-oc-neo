"use client"; import { useRouter } from "next/navigation"; import { toast } from "sonner"; import { Button } from "@/components/ui/button";
export function BajaProducto({ id, activo }: { id: number; activo: boolean }){ const router=useRouter();
  async function toggle(){ const res=await fetch("/api/productos/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({activo:!activo})}); if(!res.ok){const b=await res.json();toast.error(b?.error?.message??"Error.");return;} toast.success(activo?"Producto dado de baja.":"Producto reactivado."); router.refresh(); }
  return <Button variant={activo?"destructive":"outline"} onClick={toggle}>{activo?"Dar de baja":"Reactivar"}</Button>; }
