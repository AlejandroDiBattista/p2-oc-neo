import { apiRoute, ok, idParam } from "@/lib/http";
import { actualizarCategoria } from "@/lib/services/categorias";
export const PATCH = apiRoute(async ({ user, params, body }) => ok(await actualizarCategoria(user, idParam(params), body)), { roles: ["admin"] });

export const dynamic = "force-dynamic";
