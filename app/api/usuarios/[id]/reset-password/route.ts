import { apiRoute, ok, idParam } from "@/lib/http";
import { resetPassword } from "@/lib/services/usuarios";
export const POST = apiRoute(async ({ user, params }) => ok(await resetPassword(user, idParam(params))), { roles: ["admin"] });

export const dynamic = "force-dynamic";
