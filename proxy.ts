import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api");
  const isLogin = pathname === "/login";
  const hasCookie = !!req.cookies.get(SESSION_COOKIE)?.value;

  // /api/auth/login es público; el resto exige cookie firmada (RF-U2); el servicio re-verifica contra DB.
  if (isApi) {
    if (pathname === "/api/auth/login") return NextResponse.next();
    if (!hasCookie) return NextResponse.json({ error: { code: "NO_AUTENTICADO", message: "Se requiere iniciar sesión." } }, { status: 401 });
    return NextResponse.next();
  }
  if (isLogin) return NextResponse.next();
  if (!hasCookie) {
    const url = req.nextUrl.clone(); url.pathname = "/login"; url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"] };
