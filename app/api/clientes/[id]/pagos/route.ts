import { apiRoute, ok, idParam } from "@/lib/http";
import { registrarPago } from "@/lib/services/pagos";
export const POST = apiRoute(async ({ user, params, body }) => ok(await registrarPago(user, idParam(params), body), 201));

export const dynamic = "force-dynamic";
