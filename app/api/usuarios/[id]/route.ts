import { apiRoute, ok, idParam } from "@/lib/http";
import { actualizarUsuario } from "@/lib/services/usuarios";
export const PATCH = apiRoute(async ({ user, params, body }) => ok(await actualizarUsuario(user, idParam(params), body)), { roles: ["admin"] });

export const dynamic = "force-dynamic";
