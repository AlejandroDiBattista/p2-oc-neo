import { eq, asc } from "drizzle-orm";
import { db } from "../db";
import { categorias, productos } from "../db/schema";
import { ApiError } from "../api-error";
import { validate } from "../http";
import { categoriaCreateSchema, categoriaUpdateSchema } from "../schemas";
import { requireRole, type AuthUser } from "../auth";

// RF-P7. Alta/edición/baja simples. Baja lógica; 409 NOMBRE_DUPLICADO; 409 CATEGORIA_EN_USO.

async function nombreLibre(nombre: string, excluirId?: number) {
  const rows = await db.select({ id: categorias.id }).from(categorias).where(eq(categorias.nombre, nombre)).limit(5);
  if (rows.some((r) => r.id !== excluirId)) throw new ApiError(409, "NOMBRE_DUPLICADO", "Ya existe una categoría con ese nombre.");
}

// GET /api/categorias: todas las activas, sin paginar
export async function listarCategorias(user: AuthUser) {
  return db.select().from(categorias).where(eq(categorias.activa, true)).orderBy(asc(categorias.nombre));
}

export async function crearCategoria(user: AuthUser, data: unknown) {
  requireRole(user, ["admin"]);
  const input = validate(categoriaCreateSchema, data);
  await nombreLibre(input.nombre);
  const [c] = await db.insert(categorias).values({ nombre: input.nombre, activa: true, createdAt: Date.now() }).returning();
  return c;
}

export async function actualizarCategoria(user: AuthUser, id: number, data: unknown) {
  requireRole(user, ["admin"]);
  const input = validate(categoriaUpdateSchema, data);
  const rows = await db.select().from(categorias).where(eq(categorias.id, id)).limit(1);
  const actual = rows[0];
  if (!actual) throw ApiError.noEncontrado("Categoría no encontrada.");
  if (input.nombre !== undefined) await nombreLibre(input.nombre, id);
  // no se puede desactivar con productos activos (409 CATEGORIA_EN_USO)
  if (input.activa === false && actual.activa === true) {
    const rows = await db.select({ id: productos.id, activo: productos.activo }).from(productos).where(eq(productos.categoriaId, id));
    if (rows.some((r) => r.activo)) throw new ApiError(409, "CATEGORIA_EN_USO", "Hay productos activos en la categoria.");
  }
  const [c] = await db.update(categorias).set({ nombre: input.nombre ?? actual.nombre, activa: input.activa ?? actual.activa }).where(eq(categorias.id, id)).returning();
  return c;
}
