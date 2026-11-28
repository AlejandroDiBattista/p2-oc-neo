import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/http";
import { SESSION_COOKIE } from "@/lib/session";

// POST /api/auth/logout. 204; borra la cookie.
export const POST = apiRoute(async () => {
  const res = new NextResponse(null, { status: 204 });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
});

export const dynamic = "force-dynamic";
