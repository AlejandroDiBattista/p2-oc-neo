import { NextResponse } from "next/server";
import { login } from "@/lib/services/auth";
import { errorResponse } from "@/lib/http";
import { SESSION_COOKIE, signSession, sessionMaxAge } from "@/lib/session";

// POST /api/auth/login (público). 401 CREDENCIALES_INVALIDAS. Cookie httpOnly SameSite=Lax.
export async function POST(req: Request) {
  try {
    const text = await req.text();
    let body: unknown;
    try { body = text.trim() ? JSON.parse(text) : {}; }
    catch { const { ApiError } = await import("@/lib/api-error"); throw new ApiError(400, "JSON_INVALIDO", "El cuerpo no es JSON válido."); }
    const user = await login(body);
    const res = NextResponse.json(user, { status: 200 });
    res.cookies.set(SESSION_COOKIE, signSession(user.id), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: sessionMaxAge,
    });
    return res;
  } catch (err) { return errorResponse(err); }
}

export const dynamic = "force-dynamic";
