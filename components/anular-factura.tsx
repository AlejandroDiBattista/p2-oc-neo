"use client";
import { useState } from "react"; import { useRouter } from "next/navigation"; import { toast } from "sonner";
import { Button } from "@/components/ui/button"; import { anularFacturaAction } from "@/app/actions"; import { Input } from "@/components/ui/input"; import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
export function AnularFactura({ facturaId }: { facturaId: number }) {
  const router = useRouter(); const [motivo, setMotivo] = useState("");
  async function anular() { if (!motivo.trim()) { toast.error("El motivo es obligatorio."); return; }
    const res = await anularFacturaAction({ id: facturaId, motivo }); if (!res.ok) { toast.error(res.error.message); return; } toast.success("Factura anulada."); router.refresh(); }
  return (<AlertDialog><AlertDialogTrigger asChild><Button variant="destructive">Anular</Button></AlertDialogTrigger>
    <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>¿Anular factura?</AlertDialogTitle><AlertDialogDescription>Acción irreversible. Reingresa stock y revierte la cuenta corriente. La factura queda visible como anulada.</AlertDialogDescription></AlertDialogHeader>
      <div className="space-y-1"><Label>Motivo (obligatorio)</Label><Input value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
      <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={anular}>Anular</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>);
}
