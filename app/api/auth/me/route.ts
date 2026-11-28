import { apiRoute, ok } from "@/lib/http";
// GET /api/auth/me. 200 usuario conectado; 401 sin sesión.
export const GET = apiRoute(async ({ user }) => ok({ id: user.id, nombre: user.nombre, email: user.email, rol: user.rol }));

export const dynamic = "force-dynamic";
