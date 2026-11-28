import { apiRoute, ok, idParam } from "@/lib/http";
import { obtenerFactura } from "@/lib/services/facturas";
export const GET = apiRoute(async ({ user, params }) => ok(await obtenerFactura(user, idParam(params))));

export const dynamic = "force-dynamic";
