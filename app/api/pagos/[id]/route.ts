import { apiRoute, ok, idParam } from "@/lib/http";
import { obtenerPago } from "@/lib/services/pagos";
export const GET = apiRoute(async ({ user, params }) => ok(await obtenerPago(user, idParam(params))));

export const dynamic = "force-dynamic";
