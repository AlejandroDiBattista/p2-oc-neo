import { apiRoute, ok } from "@/lib/http";
import { tablero } from "@/lib/services/tablero";
export const GET = apiRoute(async ({ user }) => ok(await tablero(user)));

export const dynamic = "force-dynamic";
