import Link from "next/link";
import { requirePageUser } from "@/lib/page-auth";
import { listarProductos } from "@/lib/services/productos";
import { listarCategorias } from "@/lib/services/categorias";
import { money } from "@/lib/format";
import { PageHeader, EmptyState, Paginador } from "@/components/ui-kit";
import { Button } from "@/components/ui/button"; import { Card, CardContent } from "@/components/ui/card"; import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export default async function ProductosPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePageUser(); const sp = await searchParams; const admin = user.rol === "admin";
  const page = sp.page ? Number(sp.page) : 1;
  const res = await listarProductos(user, { q: sp.q, categoriaId: sp.categoriaId ? Number(sp.categoriaId) : undefined, bajoMinimo: sp.bajoMinimo === "true", activo: admin ? (sp.activo as "todos" | "true" | "false" | undefined) ?? "todos" : "true", page, pageSize: 20 });
  const cats = await listarCategorias(user);

  return (<>
    <PageHeader title="Productos" description="Catálogo y existencias." actions={admin ? <div className="flex gap-2"><Link href="/productos/categorias"><Button variant="outline">Categorías</Button></Link><Link href="/productos/nuevo"><Button>Nuevo producto</Button></Link></div> : null} />
    <Tabs defaultValue="catalogo"><TabsList><TabsTrigger value="catalogo">Catálogo</TabsTrigger><TabsTrigger value="existencias">Existencias</TabsTrigger></TabsList>
      <TabsContent value="catalogo">
        <Card><CardContent className="p-0">
          <form className="grid gap-2 border-b p-3 sm:grid-cols-4" method="get"><input name="q" defaultValue={sp.q ?? ""} placeholder="Código o descripción" className="rounded-md border px-2 py-1 text-sm" /><select name="categoriaId" defaultValue={sp.categoriaId ?? ""} className="rounded-md border px-2 py-1 text-sm"><option value="">Toda categoría</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select><label className="flex items-center gap-1 text-sm"><input type="checkbox" name="bajoMinimo" value="true" defaultChecked={sp.bajoMinimo === "true"} /> Bajo mínimo</label><Button type="submit" variant="outline" size="sm">Filtrar</Button></form>
          {res.data.length === 0 ? <div className="p-4"><EmptyState title="Sin productos" /></div> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Código</th><th className="p-3">Descripción</th><th className="p-3">Categoría</th><th className="p-3 text-right">Precio</th><th className="p-3 text-right">Existencia</th><th className="p-3 text-right">Mín.</th></tr></thead><tbody>{res.data.map((p) => <tr key={p.id} className="border-b hover:bg-accent/50"><td className="p-3 font-medium">{p.codigo}</td><td className="p-3"><Link className="underline" href={"/productos/" + p.id}>{p.descripcion}</Link>{p.bajoMinimo ? <Badge variant="destructive" className="ml-2">Bajo mínimo</Badge> : null}{!p.activo ? <Badge variant="outline" className="ml-2">Inactivo</Badge> : null}</td><td className="p-3">{p.categoria.nombre}</td><td className="p-3 text-right">{money(p.precio)}</td><td className="p-3 text-right">{p.existencia}</td><td className="p-3 text-right">{p.stockMinimo}</td></tr>)}</tbody></table></div>}
          <div className="px-3"><Paginador page={res.page} pageSize={res.pageSize} total={res.total} basePath="/productos" /></div>
        </CardContent></Card>
      </TabsContent>
      <TabsContent value="existencias"><Card><CardContent className="p-0">{res.data.length === 0 ? <div className="p-4"><EmptyState title="Sin productos" /></div> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Código</th><th className="p-3">Producto</th><th className="p-3 text-right">Existencia</th><th className="p-3 text-right">Mínimo</th><th className="p-3">Estado</th></tr></thead><tbody>{res.data.map((p) => <tr key={p.id} className="border-b"><td className="p-3">{p.codigo}</td><td className="p-3">{p.descripcion}</td><td className="p-3 text-right">{p.existencia}</td><td className="p-3 text-right">{p.stockMinimo}</td><td className="p-3">{p.bajoMinimo ? <Badge variant="destructive">Reponer</Badge> : <Badge>OK</Badge>}</td></tr>)}</tbody></table></div>}</CardContent></Card></TabsContent>
    </Tabs>
  </>);
}
