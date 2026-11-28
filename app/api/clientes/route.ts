import { apiRoute, ok } from "@/lib/http";
import { listarClientes, crearCliente } from "@/lib/services/clientes";

export const GET = apiRoute(async ({ user, req }) => {
  const sp = new URL(req.url).searchParams;
  return ok(await listarClientes(user, {
    q: sp.get("q") ?? undefined,
    conDeuda: sp.get("conDeuda") === "true",
    orden: (sp.get("orden") as "saldo" | "nombre" | null) ?? undefined,
    page: sp.get("page") ? Number(sp.get("page")) : undefined,
    pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
  }));
});

export const POST = apiRoute(async ({ user, body }) => ok(await crearCliente(user, body), 201));

export const dynamic = "force-dynamic";
