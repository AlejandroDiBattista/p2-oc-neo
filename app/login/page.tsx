"use client";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Boxes } from "lucide-react";

function LoginForm() {
  const router = useRouter(); const sp = useSearchParams();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({}); const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setSubmitting(true); setErrors({});
    const errs: Record<string, string> = {};
    if (!email.includes("@")) errs.email = "Email inválido.";
    if (!password) errs.password = "Es obligatorio.";
    if (Object.keys(errs).length) { setErrors(errs); setSubmitting(false); return; }
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    setSubmitting(false);
    if (!res.ok) { const b = await res.json().catch(() => ({})); toast.error(b?.error?.message ?? "Credenciales inválidas."); setErrors({ password: "Credenciales inválidas." }); return; }
    router.push(sp.get("next") || "/"); router.refresh();
  }

  return (<div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
    <Card className="w-full max-w-sm">
      <CardHeader className="items-center text-center"><Boxes className="h-8 w-8" /><CardTitle>Iniciar sesión</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1"><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />{errors.email ? <p className="text-sm text-destructive">{errors.email}</p> : null}</div>
          <div className="space-y-1"><Label htmlFor="password">Contraseña</Label><Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />{errors.password ? <p className="text-sm text-destructive">{errors.password}</p> : null}</div>
          <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Ingresando…" : "Ingresar"}</Button>
        </form>
      </CardContent>
    </Card>
  </div>);
}

export default function LoginPage() { return <Suspense><LoginForm /></Suspense>; }
