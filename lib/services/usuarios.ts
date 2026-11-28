import { eq, like, sql, asc, and } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "../db";
import { usuarios, type Usuario } from "../db/schema";
import { ApiError } from "../api-error";
import { validate } from "../http";
import { usuarioCreateSchema, usuarioUpdateSchema, passwordChangeSchema } from "../schemas";
import { requireRole, type AuthUser } from "../auth";
import { generarPasswordTemporal } from "../session";

// RF-U1..RF-U5. Contraseñas con bcrypt (sección 8). Bajas lógicas (regla 12).
// Permiso admin verificado en el servicio (2. ... sección 3, 10.5).

function publico(u: Usuario) {
  // nunca exponer el hash de contraseña (11.3)
  return { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, activo: u.activo, createdAt: u.createdAt };
}

async function emailLibre(email: string, excluirId?: number) {
  const rows = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, email)).limit(5);
  if (rows.some((r) => r.id !== excluirId)) throw new ApiError(409, "EMAIL_DUPLICADO", "Ya existe un usuario con ese email.");
}

export async function listarUsuarios(user: AuthUser, p: { q?: string; activo?: boolean; page?: number; pageSize?: number }) {
  requireRole(user, ["admin"]);
  const page = Math.max(1, p.page ?? 1); const pageSize = Math.min(100, Math.max(1, p.pageSize ?? 20));
  const conds = [];
  if (p.q && p.q.trim()) { const q = "%" + p.q.trim().toLowerCase() + "%"; conds.push(like(sql`lower(usuarios.nombre)`, q)); }
  if (p.activo != null) conds.push(eq(usuarios.activo, p.activo));
  const finalWhere = conds.length ? and(...conds) : undefined;
  const total = Number((await db.select({ t: sql<number>`count(*)` }).from(usuarios).where(finalWhere))[0]?.t ?? 0);
  const rows = await db.select().from(usuarios).where(finalWhere).orderBy(asc(usuarios.nombre)).limit(pageSize).offset((page - 1) * pageSize);
  return { data: rows.map(publico), page, pageSize, total };
}

export async function crearUsuario(user: AuthUser, data: unknown) {
  requireRole(user, ["admin"]);
  const input = validate(usuarioCreateSchema, data);
  await emailLibre(input.email);
  const passwordHash = await bcrypt.hash(input.password, 10);
  const [u] = await db.insert(usuarios).values({ nombre: input.nombre, email: input.email, passwordHash, rol: input.rol, activo: true, createdAt: Date.now() }).returning();
  return publico(u); // 201
}

// PATCH cualquiera de nombre, email, rol, activo. 422 OPERACION_SOBRE_SI_MISMO si un admin se desactiva o se quita el rol.
export async function actualizarUsuario(user: AuthUser, id: number, data: unknown) {
  requireRole(user, ["admin"]);
  const input = validate(usuarioUpdateSchema, data);
  const rows = await db.select().from(usuarios).where(eq(usuarios.id, id)).limit(1);
  const actual = rows[0];
  if (!actual) throw ApiError.noEncontrado("Usuario no encontrado.");
  if (input.email !== undefined) await emailLibre(input.email, id);
  // operación sobre sí mismo
  if (id === user.id) {
    if (input.activo === false) throw new ApiError(422, "OPERACION_SOBRE_SI_MISMO", "No podés desactivarte a vos mismo.");
    if (input.rol !== undefined && input.rol !== "admin") throw new ApiError(422, "OPERACION_SOBRE_SI_MISMO", "No podés quitarte el rol de admin.");
  }
  const [u] = await db.update(usuarios).set({
    nombre: input.nombre ?? actual.nombre, email: input.email ?? actual.email,
    rol: input.rol ?? actual.rol, activo: input.activo ?? actual.activo,
  }).where(eq(usuarios.id, id)).returning();
  return publico(u);
}

// RF-U5. Restablecer contraseña (admin): genera una temporal, mostrada una sola vez.
export async function resetPassword(user: AuthUser, id: number) {
  requireRole(user, ["admin"]);
  const rows = await db.select().from(usuarios).where(eq(usuarios.id, id)).limit(1);
  if (!rows[0]) throw ApiError.noEncontrado("Usuario no encontrado.");
  const passwordTemporal = generarPasswordTemporal();
  const passwordHash = await bcrypt.hash(passwordTemporal, 10);
  await db.update(usuarios).set({ passwordHash }).where(eq(usuarios.id, id));
  return { passwordTemporal };
}

// RF-U5. Cada usuario cambia la suya. 422 CONTRASENA_ACTUAL_INCORRECTA.
export async function cambiarPassword(user: AuthUser, data: unknown) {
  const input = validate(passwordChangeSchema, data);
  const rows = await db.select().from(usuarios).where(eq(usuarios.id, user.id)).limit(1);
  const actual = rows[0];
  if (!actual) throw ApiError.noEncontrado("Usuario no encontrado.");
  const ok = await bcrypt.compare(input.actual, actual.passwordHash);
  if (!ok) throw new ApiError(422, "CONTRASENA_ACTUAL_INCORRECTA", "La contraseña actual es incorrecta.");
  const passwordHash = await bcrypt.hash(input.nueva, 10);
  await db.update(usuarios).set({ passwordHash }).where(eq(usuarios.id, user.id));
}
