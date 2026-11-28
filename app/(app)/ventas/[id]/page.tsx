import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/page-auth";
import { obtenerFactura } from "@/lib/services/facturas";
import { money, arDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EstadoBadge } from "@/components/ui-kit";
import { AnularFactura } from "@/components/anular-factura";
import { PrintButton } from "@/components/print-button";

const comercio = { nombre: process.env.COMERCIO_NOMBRE ?? "Comercio", cuit: process.env.COMERCIO_CUIT ?? "", domicilio: process.env.COMERCIO_DOMICILIO ?? "", telefono: process.env.COMERCIO_TELEFONO ?? "" };

export default async function FacturaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser(); const { id } = await params;
  let f: any;
  try { f = await obtenerFactura(user, Number(id)); } catch { notFound(); }
  const formaLabel: Record<string, string> = { contado: "Contado", tarjeta: "Tarjeta", cuenta_corriente: "Cuenta corriente" };
  const pago = f.pago as Record<string, any>;

  return (<div className="mx-auto max-w-3xl">
    <div className="mb-3 flex items-center justify-between print:hidden"><Link href="/ventas"><Button variant="outline">Volver</Button></Link><div className="flex gap-2"><PrintButton />{user.rol === "admin" && f.estado === "emitida" ? <AnularFactura facturaId={f.id} /> : null}</div></div>
    <div className="rounded-lg border bg-card p-6 print:border-0" id="comprobante">
      <div className="mb-4 flex items-start justify-between border-b pb-4">
        <div><h1 className="text-xl font-bold">{comercio.nombre}</h1>{comercio.cuit ? <p className="text-sm">CUIT {comercio.cuit}</p> : null}{comercio.domicilio ? <p className="text-sm">{comercio.domicilio}</p> : null}{comercio.telefono ? <p className="text-sm">{comercio.telefono}</p> : null}</div>
        <div className="text-right"><p className="text-lg font-semibold">Comprobante {f.numeroFormateado}</p><p className="text-sm">{arDateTime(f.fecha ? new Date(f.fecha).getTime() : null)}</p><EstadoBadge estado={f.estado} /></div>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-4 text-sm"><div><p className="font-medium">Comprador</p>{f.cliente ? <><p>{f.cliente.nombre}</p><p>{f.cliente.tipoDoc} {f.cliente.nroDoc}</p><p>{f.cliente.domicilio ?? ""}</p></> : <p>Consumidor final</p>}</div><div><p className="font-medium">Vendedor</p><p>{f.vendedor?.nombre}</p></div></div>
      <table className="mb-4 w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Código</th><th className="p-2">Descripción</th><th className="p-2 text-right">Cant.</th><th className="p-2 text-right">Precio</th><th className="p-2 text-right">Subtotal</th></tr></thead><tbody>{f.items.map((i: any, k: number) => <tr key={k} className="border-b"><td className="p-2">{i.codigo}</td><td className="p-2">{i.descripcion}</td><td className="p-2 text-right">{i.cantidad}</td><td className="p-2 text-right">{money(i.precioUnitario)}</td><td className="p-2 text-right">{money(i.subtotal)}</td></tr>)}</tbody></table>
      <div className="mb-4 flex justify-end text-lg font-semibold">Total {money(f.total)}</div>
      <div className="text-sm"><p className="font-medium">Forma de pago: {formaLabel[f.pago.forma] ?? f.pago.forma}</p>
        {f.pago.forma === "contado" ? <p>Monto recibido {money(pago.montoRecibido as number)} · Vuelto {money(pago.vuelto as number)}</p> : null}
        {f.pago.forma === "tarjeta" ? <p>{(pago.tarjeta as { tipo: string }).tipo} · {(pago.tarjeta as { marca: string }).marca} · **** {(pago.tarjeta as { ultimos4: string }).ultimos4}</p> : null}
        {f.pago.forma === "cuenta_corriente" ? <p>Saldo del cliente {money(f.saldoCliente ?? 0)}</p> : null}
      </div>
      {f.estado === "anulada" && f.anulacion ? <div className="mt-4 rounded border border-destructive p-3 text-sm text-destructive"><p className="font-semibold">ANULADA</p><p>{arDateTime(f.anulacion.fecha ? new Date(f.anulacion.fecha as string).getTime() : null)} · {f.anulacion.usuario?.nombre}</p><p>Motivo: {f.anulacion.motivo}</p></div> : null}
      <p className="mt-4 text-xs text-muted-foreground">Comprobante interno, no válido como factura fiscal.</p>
    </div>
  </div>);
}
