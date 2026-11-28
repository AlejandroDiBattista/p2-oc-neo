import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/page-auth";
import { obtenerProducto } from "@/lib/services/productos";
import { movimientosDeProducto } from "@/lib/services/movimientosStock";
import { listarCategorias } from "@/lib/services/categorias";
import { money, arDateTime } from "@/lib/format";
import { PageHeader, EmptyState, EstadoBadge } from "@/components/ui-kit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"; import { Badge } from "@/components/ui/badge"; import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ProductoForm } from "@/components/producto-form"; import { MovimientoStockForm } from "@/components/movimiento-stock-form"; import { BajaProducto } from "@/components/baja-producto";

export default async function ProductoPage({ params }: { params: Promise<{ id: string }> }) {
  const user=await requirePageUser(); const { id }=await params; const admin=user.rol==="admin";
  let p; try { p=await obtenerProducto(user, Number(id)); } catch { notFound(); }
  const movs=await movimientosDeProducto(user, p.id, { pageSize: 50 }); const cats=await listarCategorias(user);

  return (<>
    <PageHeader title={p.codigo+" · "+p.descripcion} description={p.categoria.nombre} actions={<><Badge variant={p.activo?"default":"outline"}>{p.activo?"Activo":"Inactivo"}</Badge>{p.bajoMinimo?<Badge variant="destructive">Bajo mínimo</Badge>:null}</>} />
    <div className="grid gap-4 sm:grid-cols-3"><Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Precio</CardTitle></CardHeader><CardContent className="text-xl">{money(p.precio)}</CardContent></Card><Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Existencia</CardTitle></CardHeader><CardContent className="text-xl">{p.existencia}</CardContent></Card><Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Stock mínimo</CardTitle></CardHeader><CardContent className="text-xl">{p.stockMinimo}</CardContent></Card></div>
    <Tabs defaultValue="movimientos" className="mt-4">
      <TabsList>{admin?<TabsTrigger value="editar">Editar</TabsTrigger>:null}{admin?<TabsTrigger value="stock">Stock</TabsTrigger>:null}<TabsTrigger value="movimientos">Movimientos</TabsTrigger></TabsList>
      {admin?<TabsContent value="editar"><Card><CardContent className="pt-4"><ProductoForm categorias={cats} editar init={{ id:p.id, codigo:p.codigo, descripcion:p.descripcion, categoriaId:p.categoria.id, precio:p.precio, stockMinimo:p.stockMinimo }} /><div className="mt-4"><BajaProducto id={p.id} activo={p.activo} /></div></CardContent></Card></TabsContent>:null}
      {admin?<TabsContent value="stock"><Card><CardContent className="pt-4"><MovimientoStockForm productoId={p.id} /></CardContent></Card></TabsContent>:null}
      <TabsContent value="movimientos"><Card><CardContent className="p-0">{movs.data.length===0?<div className="p-4"><EmptyState title="Sin movimientos" /></div>:<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Fecha</th><th className="p-3">Tipo</th><th className="p-3 text-right">Cant.</th><th className="p-3 text-right">Existencia</th><th className="p-3">Motivo</th><th className="p-3">Usuario</th><th className="p-3">Ref.</th></tr></thead><tbody>{movs.data.map((m)=><tr key={m.id} className="border-b"><td className="p-3">{arDateTime(m.fecha?new Date(m.fecha).getTime():null)}</td><td className="p-3"><EstadoBadge estado={m.tipo} /></td><td className="p-3 text-right">{m.cantidad}</td><td className="p-3 text-right">{m.existenciaResultante}</td><td className="p-3">{m.motivo??""}</td><td className="p-3">{m.usuario.nombre}</td><td className="p-3">{m.referencia?.numero??""}</td></tr>)}</tbody></table></div>}</CardContent></Card></TabsContent>
    </Tabs>
  </>);
}
