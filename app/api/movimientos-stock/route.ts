import { apiRoute, ok } from "@/lib/http";
import { listarMovimientosStock } from "@/lib/services/movimientosStock";
export const GET = apiRoute(async ({ user, req }) => {
  const sp = new URL(req.url).searchParams;
  return ok(await listarMovimientosStock(user, {
    productoId: sp.get("productoId") ? Number(sp.get("productoId")) : undefined,
    tipo: sp.get("tipo") ?? undefined, desde: sp.get("desde") ?? undefined, hasta: sp.get("hasta") ?? undefined,
    page: sp.get("page") ? Number(sp.get("page")) : undefined, pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
  }));
});

export const dynamic = "force-dynamic";
