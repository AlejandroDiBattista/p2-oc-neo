import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";

const COOKIE_NAME = "p4_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 días

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET no está configurado");
  return s;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

export type SessionPayload = { uid: number; exp: number };

export function signSession(uid: number): string {
  const payload: SessionPayload = { uid, exp: Date.now() + SESSION_TTL_MS };
  const body = b64url(JSON.stringify(payload));
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return body + "." + sig;
}

export function verifySession(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (typeof payload.uid !== "number" || typeof payload.exp !== "number") return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch { return null; }
}

export const SESSION_COOKIE = COOKIE_NAME;
export const sessionMaxAge = Math.floor(SESSION_TTL_MS / 1000);
export function generarPasswordTemporal(): string { return randomBytes(9).toString("base64url"); }
