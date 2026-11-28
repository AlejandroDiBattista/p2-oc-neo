import { apiRoute } from "@/lib/http";
import { cambiarPassword } from "@/lib/services/usuarios";
// PUT /api/auth/password. actual + nueva (mín 8). 204; 422 CONTRASENA_ACTUAL_INCORRECTA.
export const PUT = apiRoute(async ({ user, body }) => { await cambiarPassword(user, body); return { status: 204, data: undefined }; });

export const dynamic = "force-dynamic";
