import { apiRoute, ok } from "@/lib/http";
import { proximoNumero } from "@/lib/services/facturas";
export const GET = apiRoute(async ({ user }) => ok(await proximoNumero(user)));

export const dynamic = "force-dynamic";
