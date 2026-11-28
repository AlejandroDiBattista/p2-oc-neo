import { apiRoute, ok, idParam } from "@/lib/http";
import { movimientosDeProducto } from "@/lib/services/movimientosStock";
import { registrarMovimiento } from "@/lib/services/productos";

export const GET = apiRoute(async ({ user, params, req }) => {
  const sp = new URL(req.url).searchParams;
  return ok(await movimientosDeProducto(user, idParam(params), { page: sp.get("page") ? Number(sp.get("page")) : undefined, pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined }));
});

export const POST = apiRoute(async ({ user, params, body }) => ok(await registrarMovimiento(user, idParam(params), body), 201), { roles: ["admin"] });

export const dynamic = "force-dynamic";
