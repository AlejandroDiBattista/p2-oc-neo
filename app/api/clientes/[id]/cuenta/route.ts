import { apiRoute, ok, idParam } from "@/lib/http";
import { cuentaCorriente } from "@/lib/services/clientes";
export const GET = apiRoute(async ({ user, params, req }) => {
  const sp = new URL(req.url).searchParams;
  return ok(await cuentaCorriente(user, idParam(params), { desde: sp.get("desde") ?? undefined, hasta: sp.get("hasta") ?? undefined }));
});

export const dynamic = "force-dynamic";
