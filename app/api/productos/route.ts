import { apiRoute, ok } from "@/lib/http";
import { listarProductos, crearProducto } from "@/lib/services/productos";

export const GET = apiRoute(async ({ user, req }) => {
  const sp = new URL(req.url).searchParams;
  return ok(await listarProductos(user, {
    q: sp.get("q") ?? undefined,
    categoriaId: sp.get("categoriaId") ? Number(sp.get("categoriaId")) : undefined,
    bajoMinimo: sp.get("bajoMinimo") === "true",
    activo: (sp.get("activo") as "true" | "false" | "todos" | null) ?? undefined,
    page: sp.get("page") ? Number(sp.get("page")) : undefined,
    pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
  }));
});

export const POST = apiRoute(async ({ user, body }) => ok(await crearProducto(user, body), 201), { roles: ["admin"] });

export const dynamic = "force-dynamic";
