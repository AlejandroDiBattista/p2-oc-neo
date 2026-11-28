import { ZodError, type ZodType } from "zod";
import { NextResponse } from "next/server";
import { ApiError } from "./api-error";
import { requireUser, requireRole, type AuthUser } from "./auth";
import type { Rol } from "./schemas";

export type RouteArgs = {
  req: Request;
  params: Record<string, string>;
  body: unknown;
  user: AuthUser;
};

export type ApiResult<T> = { status?: number; data: T } | Response;

export function ok<T>(data: T, status = 200): ApiResult<T> { return { status, data }; }

// Convierte cualquier error al formato estándar de la sección 11.1.
export function errorResponse(err: unknown): Response {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) } }, { status: err.status });
  }
  if (err instanceof ZodError) {
    return NextResponse.json({ error: { code: "VALIDACION", message: "Hay campos con errores.", details: zodDetails(err) } }, { status: 422 });
  }
  // Un error inesperado se registra en el servidor y nunca llega al cliente con su detalle (10.4, 11.8)
  console.error("ERROR_INTERNO", err);
  return NextResponse.json({ error: { code: "ERROR_INTERNO", message: "Ocurrió un error inesperado." } }, { status: 500 });
}

export function zodDetails(err: ZodError): { campo: string; mensaje: string }[] {
  return err.issues.map((i) => ({ campo: i.path.join(".") || "(root)", mensaje: i.message }));
}

// Valida con esquema Zod; en fallo lanza ApiError 422 VALIDACION (10.4).
export function validate<T>(schema: ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) throw new ApiError(422, "VALIDACION", "Hay campos con errores.", zodDetails(r.error));
  return r.data;
}

type WrapOpts = { auth?: boolean; roles?: Rol[] };

// Envoltorio común de Route Handlers (10.3): exige sesión, resuelve params, lee JSON, traduce errores.
export function apiRoute(handler: (args: RouteArgs) => Promise<ApiResult<unknown>>, opts: WrapOpts = {}) {
  const { auth = true, roles } = opts;
  return async (req: Request, ctx: { params?: Promise<Record<string, string>> | Record<string, string> }) => {
    try {
      let user: AuthUser;
      if (auth) {
        user = await requireUser();
        if (roles) requireRole(user, roles);
      } else {
        user = { id: 0, nombre: "", email: "", rol: "vendedor", activo: true };
      }
      const params = (ctx?.params ? await ctx.params : {}) as Record<string, string>;
      let body: unknown = undefined;
      if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "DELETE") {
        const text = await req.text();
        if (text.trim().length > 0) {
          try { body = JSON.parse(text); }
          catch { throw new ApiError(400, "JSON_INVALIDO", "El cuerpo no es JSON válido."); }
        }
      }
      const result = await handler({ req, params, body, user });
      if (result instanceof Response) return result;
      if (result === undefined || result.data === undefined) return new NextResponse(null, { status: result?.status ?? 204 });
      return NextResponse.json(result.data, { status: result?.status ?? 200 });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function idParam(params: Record<string, string>, key = "id"): number {
  const n = Number(params[key]);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(404, "NO_ENCONTRADO", "No encontrado.");
  return n;
}
