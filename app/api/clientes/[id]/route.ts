import { apiRoute, ok, idParam } from "@/lib/http";
import { obtenerCliente, actualizarCliente } from "@/lib/services/clientes";
export const GET = apiRoute(async ({ user, params }) => ok(await obtenerCliente(user, idParam(params))));
export const PATCH = apiRoute(async ({ user, params, body }) => ok(await actualizarCliente(user, idParam(params), body)));

export const dynamic = "force-dynamic";
