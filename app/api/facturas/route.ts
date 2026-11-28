import { apiRoute, ok } from "@/lib/http";
import { listarFacturas, crearFactura } from "@/lib/services/facturas";

export const GET = apiRoute(async ({ user, req }) => {
  const sp = new URL(req.url).searchParams;
  return ok(await listarFacturas(user, {
    q: sp.get("q") ?? undefined, desde: sp.get("desde") ?? undefined, hasta: sp.get("hasta") ?? undefined,
    clienteId: sp.get("clienteId") ? Number(sp.get("clienteId")) : undefined,
    vendedorId: sp.get("vendedorId") ? Number(sp.get("vendedorId")) : undefined,
    forma: sp.get("forma") ?? undefined, estado: sp.get("estado") ?? undefined,
    page: sp.get("page") ? Number(sp.get("page")) : undefined, pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
  }));
});

// RF-V1..RF-V6. 201; todo en una transacción. precios/total del servidor.
export const POST = apiRoute(async ({ user, body }) => ok(await crearFactura(user, body), 201));

export const dynamic = "force-dynamic";
