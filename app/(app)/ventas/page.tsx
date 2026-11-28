import Link from "next/link";
import { requirePageUser } from "@/lib/page-auth";
import { listarFacturas } from "@/lib/services/facturas";
import { listarUsuarios } from "@/lib/services/usuarios";
import { money, arDateTime } from "@/lib/format";
import { PageHeader, EmptyState, Paginador, EstadoBadge } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function VentasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const page = sp.page ? Number(sp.page) : 1;
  const res = await listarFacturas(user, {
    q: sp.q, desde: sp.desde, hasta: sp.hasta,
    clienteId: sp.clienteId ? Number(sp.clienteId) : undefined,
    vendedorId: sp.vendedorId ? Number(sp.vendedorId) : undefined,
    forma: sp.forma, estado: sp.estado, page, pageSize: 20,
  });
  const formaLabel: Record<string, string> = { contado: "Contado", tarjeta: "Tarjeta", cuenta_corriente: "Cuenta corriente" };

  return (<>
    <PageHeader title="Facturas" description={"Total emitido: " + money(res.totalEmitido)} actions={<Link href="/ventas/nueva"><Button>Nueva venta</Button></Link>} />
    <Card><CardContent className="p-0">
      <form className="grid gap-2 border-b p-3 sm:grid-cols-2 lg:grid-cols-4" method="get">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Número o cliente" className="rounded-md border px-2 py-1 text-sm" />
        <input name="desde" type="date" defaultValue={sp.desde ?? ""} className="rounded-md border px-2 py-1 text-sm" />
        <input name="hasta" type="date" defaultValue={sp.hasta ?? ""} className="rounded-md border px-2 py-1 text-sm" />
        <select name="forma" defaultValue={sp.forma ?? ""} className="rounded-md border px-2 py-1 text-sm"><option value="">Toda forma</option><option value="contado">Contado</option><option value="tarjeta">Tarjeta</option><option value="cuenta_corriente">Cuenta corriente</option></select>
        <select name="estado" defaultValue={sp.estado ?? ""} className="rounded-md border px-2 py-1 text-sm"><option value="">Todo estado</option><option value="emitida">Emitida</option><option value="anulada">Anulada</option></select>
        <Button type="submit" variant="outline" size="sm">Filtrar</Button>
      </form>
      {res.data.length === 0 ? <div className="p-4"><EmptyState title="Sin facturas" description="No hay facturas con esos filtros." /></div> : (
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Número</th><th className="p-3">Fecha</th><th className="p-3">Cliente</th><th className="p-3">Vendedor</th><th className="p-3">Forma</th><th className="p-3">Estado</th><th className="p-3 text-right">Total</th></tr></thead>
          <tbody>{res.data.map((f) => <tr key={f.id} className="border-b hover:bg-accent/50"><td className="p-3"><Link className="font-medium underline" href={"/ventas/" + f.id}>{f.numeroFormateado}</Link></td><td className="p-3">{arDateTime(f.fecha ? new Date(f.fecha).getTime() : null)}</td><td className="p-3">{f.clienteNombre ?? "Consumidor final"}</td><td className="p-3">{f.vendedorNombre}</td><td className="p-3">{formaLabel[f.formaPago] ?? f.formaPago}</td><td className="p-3"><EstadoBadge estado={f.estado} /></td><td className="p-3 text-right">{money(f.total)}</td></tr>)}</tbody></table></div>
      )}
      <div className="px-3"><Paginador page={res.page} pageSize={res.pageSize} total={res.total} basePath="/ventas" /></div>
    </CardContent></Card>
  </>);
}
