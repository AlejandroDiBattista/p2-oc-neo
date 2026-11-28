import { apiRoute, ok, idParam } from "@/lib/http";
import { obtenerProducto, actualizarProducto } from "@/lib/services/productos";
export const GET = apiRoute(async ({ user, params }) => ok(await obtenerProducto(user, idParam(params))));
export const PATCH = apiRoute(async ({ user, params, body }) => ok(await actualizarProducto(user, idParam(params), body)), { roles: ["admin"] });

export const dynamic = "force-dynamic";
