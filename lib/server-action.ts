import { requireUser, requireRole } from "./auth";
import { ApiError } from "./api-error";
import { ZodError } from "zod";
import type { Rol } from "./schemas";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string; details?: unknown } };

// Envoltorio equivalente a Route Handlers (10.3): no lanza; devuelve { ok, data } | { ok: false, error }.
export function action(fn: (args: { user: Awaited<ReturnType<typeof requireUser>>; input: unknown }) => Promise<unknown>, opts: { roles?: Rol[] } = {}) {
  return async (input: unknown): Promise<ActionResult<unknown>> => {
    try {
      const user = await requireUser();
      if (opts.roles) requireRole(user, opts.roles);
      const data = await fn({ user, input });
      return { ok: true, data };
    } catch (err) {
      if (err instanceof ApiError) return { ok: false, error: { code: err.code, message: err.message, details: err.details } };
      if (err instanceof ZodError) return { ok: false, error: { code: "VALIDACION", message: "Hay campos con errores.", details: err.issues.map((i) => ({ campo: i.path.join("."), mensaje: i.message })) } };
      console.error("ERROR_INTERNO (action)", err);
      return { ok: false, error: { code: "ERROR_INTERNO", message: "Ocurrió un error inesperado." } };
    }
  };
}
