"use client"; import { useState } from "react"; import { useRouter } from "next/navigation"; import { toast } from "sonner";
import { Button } from "@/components/ui/button"; import { Input } from "@/components/ui/input"; import { Card, CardContent } from "@/components/ui/card";
type C={id:number;nombre:string;activa:boolean};
export function CategoriasManager({categorias,esAdmin}:{categorias:C[];esAdmin:boolean}){ const router=useRouter(); const [nombre,setNombre]=useState("");
  async function add(){ const res=await fetch("/api/categorias",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nombre})}); const b=await res.json(); if(!res.ok){toast.error(b?.error?.message??"Error.");return;} setNombre(""); router.refresh(); }
  async function rename(id:number,nombre:string){ const res=await fetch("/api/categorias/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({nombre})}); const b=await res.json(); if(!res.ok){toast.error(b?.error?.message??"Error.");return;} router.refresh(); }
  async function baja(id:number){ const res=await fetch("/api/categorias/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({activa:false})}); const b=await res.json(); if(!res.ok){toast.error(b?.error?.message??"Error.");return;} router.refresh(); }
  return (<Card><CardContent className="space-y-3 pt-4">
    {esAdmin?<div className="flex gap-2"><Input placeholder="Nueva categoría" value={nombre} onChange={(e)=>setNombre(e.target.value)}/><Button onClick={add}>Agregar</Button></div>:null}
    <ul className="divide-y">{categorias.map((c)=><li key={c.id} className="flex items-center justify-between py-2"><span>{c.nombre}</span>{esAdmin?<span className="flex gap-2"><Button variant="outline" size="sm" onClick={()=>{const n=prompt("Nombre",c.nombre);if(n)rename(c.id,n);}}>Editar</Button><Button variant="ghost" size="sm" onClick={()=>baja(c.id)}>Baja</Button></span>:null}</li>)}</ul>
  </CardContent></Card>); }
