import { apiRoute, ok, idParam } from "@/lib/http";
import { listarUsuarios, crearUsuario } from "@/lib/services/usuarios";

export const GET = apiRoute(async ({ user, req }) => {
  const sp = new URL(req.url).searchParams;
  return ok(await listarUsuarios(user, {
    q: sp.get("q") ?? undefined,
    activo: sp.has("activo") ? sp.get("activo") === "true" : undefined,
    page: sp.get("page") ? Number(sp.get("page")) : undefined,
    pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
  }));
}, { roles: ["admin"] });

export const POST = apiRoute(async ({ user, body }) => ok(await crearUsuario(user, body), 201), { roles: ["admin"] });

export const dynamic = "force-dynamic";
