import { apiRoute, ok, idParam } from "@/lib/http";
import { anularFactura } from "@/lib/services/facturas";
// solo admin (sección 3, RF-V9); motivo obligatorio
export const POST = apiRoute(async ({ user, params, body }) => ok(await anularFactura(user, idParam(params), body)), { roles: ["admin"] });

export const dynamic = "force-dynamic";
