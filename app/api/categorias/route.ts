import { apiRoute, ok } from "@/lib/http";
import { listarCategorias, crearCategoria } from "@/lib/services/categorias";
export const GET = apiRoute(async ({ user }) => ok(await listarCategorias(user)));
export const POST = apiRoute(async ({ user, body }) => ok(await crearCategoria(user, body), 201), { roles: ["admin"] });

export const dynamic = "force-dynamic";
