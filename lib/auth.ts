import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { usuarios, type Usuario } from "./db/schema";
import { ApiError } from "./api-error";
import { SESSION_COOKIE, verifySession } from "./session";
import type { Rol } from "./schemas";

export type AuthUser = Pick<Usuario, "id" | "nombre" | "email" | "rol" | "activo">;

// El usuario se resuelve contra la base de datos EN CADA PEDIDO (10.5):
// un usuario desactivado o con otro rol pierde el acceso de inmediato aunque conserve la cookie.
export async function getCurrentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const payload = verifySession(token);
  if (!payload) return null;
  const rows = await db.select().from(usuarios).where(eq(usuarios.id, payload.uid)).limit(1);
  const u = rows[0];
  if (!u || !u.activo) return null; // usuario desactivado no puede entrar (RF-U4)
  return { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, activo: u.activo };
}

export async function requireUser(): Promise<AuthUser> {
  const u = await getCurrentUser();
  if (!u) throw new ApiError(401, "NO_AUTENTICADO", "Se requiere iniciar sesión.");
  return u;
}

// Verificación de permisos en el servidor, no solo ocultar botones (sección 3, 10.5, 10.8.2)
export function requireRole(user: AuthUser, roles: Rol[]): void {
  if (!roles.includes(user.rol)) throw new ApiError(403, "SIN_PERMISO", "No tenés permiso para esta operación.");
}
