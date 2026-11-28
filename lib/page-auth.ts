import { redirect } from "next/navigation";
import { getCurrentUser, type AuthUser } from "./auth";
export async function requirePageUser(): Promise<AuthUser> { const u = await getCurrentUser(); if (!u) redirect("/login"); return u; }
export async function requirePageAdmin(): Promise<AuthUser> { const u = await requirePageUser(); if (u.rol !== "admin") redirect("/"); return u; }
