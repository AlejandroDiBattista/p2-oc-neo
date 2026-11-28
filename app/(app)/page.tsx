import { requirePageUser } from "@/lib/page-auth";
import { tablero } from "@/lib/services/tablero";
import { listarProductos } from "@/lib/services/productos";
import { money } from "@/lib/format";
import { PageHeader } from "@/components/ui-kit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VentasDiariasChart, PorFormaChart } from "@/components/dashboard-charts";

export default async function InicioPage() {
  const user = await requirePageUser();
  const data = await tablero(user);
  const bajo = await listarProductos(user, { bajoMinimo: true, pageSize: 100, activo: "true" });

  const kpis = [
    { label: "Ventas del día", valor: money(data.hoy.importe), sub: data.hoy.cantidad + " facturas" },
    { label: "Ventas del mes", valor: money(data.mes.importe), sub: data.mes.cantidad + " facturas · ticket " + money(data.mes.ticketPromedio) },
    { label: "Total adeudado", valor: money(data.cuentasCorrientes.totalAdeudado), sub: data.cuentasCorrientes.clientesConSaldo + " clientes con saldo" },
    { label: "Bajo el mínimo", valor: String(data.bajoMinimo.cantidad), sub: "productos a reponer" },
  ];

  return (<>
    <PageHeader title="Inicio" description="Tablero con indicadores y gráficos." />
    <div className="grid gap-4 @md:grid-cols-2 @5xl:grid-cols-4">
      {kpis.map((k) => (<Card key={k.label}><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{k.label}</CardTitle></CardHeader><CardContent><div className="text-xl font-semibold tracking-tight tabular-nums wrap-anywhere">{k.valor}</div><div className="text-xs text-muted-foreground">{k.sub}</div></CardContent></Card>))}
    </div>
    <div className="mt-4 grid gap-4 @2xl:grid-cols-2">
      <Card className="min-w-0"><CardHeader><CardTitle className="text-base">Ventas diarias (últimos 30 días)</CardTitle></CardHeader><CardContent><div className="relative w-full"><VentasDiariasChart data={data.ventasDiarias} /></div></CardContent></Card>
      <Card className="min-w-0"><CardHeader><CardTitle className="text-base">Ventas del mes por forma de pago</CardTitle></CardHeader><CardContent><div className="relative mx-auto w-full max-w-xs"><PorFormaChart data={data.porFormaDePago} /></div></CardContent></Card>
    </div>
    <div className="mt-4 grid gap-4 @2xl:grid-cols-2">
      <Card><CardHeader><CardTitle className="text-base">5 más vendidos del mes</CardTitle></CardHeader><CardContent>
        <ul className="divide-y">{data.masVendidos.length === 0 ? <li className="py-2 text-sm text-muted-foreground">Sin datos.</li> : data.masVendidos.map((m) => <li key={m.productoId} className="flex justify-between py-2 text-sm"><span>{m.codigo} · {m.descripcion}</span><span className="text-muted-foreground">{m.unidades} u · {money(m.importe)}</span></li>)}</ul>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">Productos bajo el mínimo</CardTitle></CardHeader><CardContent>
        <ul className="divide-y">{bajo.data.length === 0 ? <li className="py-2 text-sm text-muted-foreground">Sin productos bajo el mínimo.</li> : bajo.data.map((p) => <li key={p.id} className="flex justify-between py-2 text-sm"><span>{p.codigo} · {p.descripcion}</span><span className="text-muted-foreground">{p.existencia} / {p.stockMinimo}</span></li>)}</ul>
      </CardContent></Card>
    </div>
  </>);
}
