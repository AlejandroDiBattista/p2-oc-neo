import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "../db";
import { usuarios } from "../db/schema";
import { ApiError } from "../api-error";
import { validate } from "../http";
import { loginSchema } from "../schemas";
import type { AuthUser } from "../auth";

// RF-U1. email + contraseña. 401 CREDENCIALES_INVALIDAS igual para email inexistente, password incorrecto o inactivo.
export async function login(data: unknown): Promise<AuthUser> {
  const input = validate(loginSchema, data);
  const rows = await db.select().from(usuarios).where(eq(usuarios.email, input.email)).limit(1);
  const u = rows[0];
  // no revelar cuál de los tres casos ocurrió
  const dummy = "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalid";
  const okPass = u ? await bcrypt.compare(input.password, u.passwordHash) : await bcrypt.compare(input.password, dummy);
  if (!u || !okPass || !u.activo) throw new ApiError(401, "CREDENCIALES_INVALIDAS", "Credenciales inválidas.");
  return { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, activo: u.activo };
}
