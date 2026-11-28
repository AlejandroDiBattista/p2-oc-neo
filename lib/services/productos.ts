import { and, eq, like, or, sql, desc, asc } from "drizzle-orm";
import { db } from "../db";
import { productos, categorias, type Producto } from "../db/schema";
import { ApiError } from "../api-error";
import { validate } from "../http";
import { productoCreateSchema, productoUpdateSchema, movimientoStockSchema } from "../schemas";
import { isoUtc } from "../format";
import { moverStock } from "./stock";
import { requireRole, type AuthUser } from "../auth";

// RF-P1..RF-P7. Alta/edición/baja solo admin (verificado en la ruta). existencia NO se edita a mano (11.4).

export type ProductoDTO = ReturnType<typeof productoDTO>;
export function productoDTO(p: Producto, categoriaNombre: string) {
  return {
    id: p.id, codigo: p.codigo, descripcion: p.descripcion,
    categoria: { id: p.categoriaId, nombre: categoriaNombre },
    precio: p.precio, existencia: p.existencia, stockMinimo: p.stockMinimo,
    bajoMinimo: p.existencia <= p.stockMinimo, activo: p.activo, createdAt: isoUtc(p.createdAt),
  };
}

async function categoriaNombreDe(categoriaId: number): Promise<string> {
  const c = await db.select({ nombre: categorias.nombre }).from(categorias).where(eq(categorias.id, categoriaId)).limit(1);
  return c[0]?.nombre ?? "";
}

async function categoriaExiste(categoriaId: number) {
  const c = await db.select({ id: categorias.id }).from(categorias).where(eq(categorias.id, categoriaId)).limit(1);
  if (!c[0]) throw ApiError.validacion("Categoría inexistente.", [{ campo: "categoriaId", mensaje: "No existe." }]);
}

async function codigoLibre(codigo: string, excluirId?: number) {
  const rows = await db.select({ id: productos.id }).from(productos).where(eq(productos.codigo, codigo)).limit(5);
  if (rows.some((r) => r.id !== excluirId)) throw new ApiError(409, "CODIGO_DUPLICADO", "Ya existe un producto con ese código.");
}

export type ListarProductosParams = { q?: string; categoriaId?: number; bajoMinimo?: boolean; activo?: "true" | "false" | "todos"; page?: number; pageSize?: number };

export async function listarProductos(user: AuthUser, p: ListarProductosParams) {
  const page = Math.max(1, p.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, p.pageSize ?? 20));
  const conds = [];
  if (p.q && p.q.trim()) {
    const q = "%" + p.q.trim().toLowerCase() + "%";
    conds.push(or(like(sql`lower(productos.codigo)`, q), like(sql`lower(productos.descripcion)`, q)));
  }
  if (p.categoriaId != null) conds.push(eq(productos.categoriaId, p.categoriaId));
  if (p.bajoMinimo) conds.push(sql`${productos.existencia} <= ${productos.stockMinimo}`);
  // activo por defecto true; el admin puede pedir todos (11.4)
  const activo = p.activo ?? "true";
  if (activo !== "todos") {
    const admin = user.rol === "admin";
    const val = activo === "false" ? false : true;
    if (val === false && !admin) { /* vendedor no puede ver inactivos */ conds.push(eq(productos.activo, true)); }
    else conds.push(eq(productos.activo, val));
  }
  const where = conds.length ? and(...conds) : undefined;
  const totalRows = await db.select({ total: sql<number>`count(*)` }).from(productos).where(where);
  const total = Number(totalRows[0]?.total ?? 0);
  const rows = await db.select({ p: productos, catNombre: categorias.nombre })
    .from(productos).leftJoin(categorias, eq(categorias.id, productos.categoriaId)).where(where)
    .orderBy(asc(productos.descripcion)).limit(pageSize).offset((page - 1) * pageSize);
  return { data: rows.map((r) => productoDTO(r.p, r.catNombre ?? "")), page, pageSize, total };
}

export async function obtenerProducto(user: AuthUser, id: number) {
  const rows = await db.select({ p: productos, catNombre: categorias.nombre }).from(productos).leftJoin(categorias, eq(categorias.id, productos.categoriaId)).where(eq(productos.id, id)).limit(1);
  const r = rows[0];
  if (!r) throw ApiError.noEncontrado("Producto no encontrado.");
  return productoDTO(r.p, r.catNombre ?? "");
}

// RF-P2. Código único; stock inicial se carga como ingreso (no se acepta existencia). 409 CODIGO_DUPLICADO.
export async function crearProducto(user: AuthUser, data: unknown) {
  requireRole(user, ["admin"]);
  const input = validate(productoCreateSchema, data);
  await categoriaExiste(input.categoriaId);
  await codigoLibre(input.codigo);
  const createdAt = Date.now();
  return db.transaction(async (tx) => {
    const [p] = await tx.insert(productos).values({
      codigo: input.codigo, descripcion: input.descripcion, categoriaId: input.categoriaId,
      precio: input.precio, existencia: 0, stockMinimo: input.stockMinimo ?? 0, activo: true, createdAt,
    }).returning();
    // stockInicial -> movimiento de ingreso motivo "Stock inicial" (11.4)
    if ((input.stockInicial ?? 0) > 0) {
      await moverStock(tx, { productoId: p.id, tipo: "ingreso", cantidad: input.stockInicial!, motivo: "Stock inicial", usuarioId: user.id, fecha: createdAt });
    }
    const fresh = await tx.select().from(productos).where(eq(productos.id, p.id)).limit(1);
    const cat = await tx.select({ nombre: categorias.nombre }).from(categorias).where(eq(categorias.id, p.categoriaId)).limit(1);
    return productoDTO(fresh[0], cat[0]?.nombre ?? "");
  });
}

// RF-P2/P3. PATCH cualquiera + activo. 409 CODIGO_DUPLICADO. 422 si llega "existencia" (esquema strict, 11.4).
export async function actualizarProducto(user: AuthUser, id: number, data: unknown) {
  requireRole(user, ["admin"]);
  const input = validate(productoUpdateSchema, data);
  const rows = await db.select().from(productos).where(eq(productos.id, id)).limit(1);
  const actual = rows[0];
  if (!actual) throw ApiError.noEncontrado("Producto no encontrado.");
  if (input.codigo !== undefined) await codigoLibre(input.codigo, id);
  if (input.categoriaId !== undefined) await categoriaExiste(input.categoriaId);
  const [p] = await db.update(productos).set({
    codigo: input.codigo ?? actual.codigo,
    descripcion: input.descripcion ?? actual.descripcion,
    categoriaId: input.categoriaId ?? actual.categoriaId,
    precio: input.precio ?? actual.precio,
    stockMinimo: input.stockMinimo ?? actual.stockMinimo,
    activo: input.activo ?? actual.activo,
  }).where(eq(productos.id, id)).returning();
  return productoDTO(p, await categoriaNombreDe(p.categoriaId));
}

// RF-P4/P5. Movimiento manual de stock (admin). En una transacción (regla 2). 409 STOCK_INSUFICIENTE.
export async function registrarMovimiento(user: AuthUser, productoId: number, data: unknown) {
  requireRole(user, ["admin"]);
  const input = validate(movimientoStockSchema, data);
  const rows = await db.select().from(productos).where(eq(productos.id, productoId)).limit(1);
  if (!rows[0]) throw ApiError.noEncontrado("Producto no encontrado.");
  const cantidad = input.tipo === "ingreso" ? input.cantidad : -input.cantidad; // el signo lo pone el servidor
  return db.transaction(async (tx) => {
    const mov = await moverStock(tx, {
      productoId, tipo: input.tipo, cantidad, motivo: input.motivo, usuarioId: user.id, fecha: Date.now(),
    });
    const prod = await tx.select({ codigo: productos.codigo }).from(productos).where(eq(productos.id, productoId)).limit(1);
    return {
      id: mov.id, producto: { id: productoId, codigo: prod[0]?.codigo ?? "" }, tipo: mov.tipo,
      cantidad: mov.cantidad, existenciaResultante: mov.existenciaResultante, motivo: mov.motivo,
      referencia: null, usuario: { id: user.id, nombre: user.nombre }, fecha: isoUtc(mov.fecha),
    };
  });
}
