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

  // Usuarios de prueba (seed). Acceso rápido para demos.
  const TEST_USERS = {
    admin: { email: "admin@ferreteria.test", password: "admin1234", label: "Entrar como Administrador" },
    vendedor: { email: "vendedor@ferreteria.test", password: "vendedor1234", label: "Entrar como Vendedor" },
  } as const;

  async function loginCon(emailVal: string, passwordVal: string) {
    setSubmitting(true); setErrors({});
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: emailVal, password: passwordVal }) });
    setSubmitting(false);
    if (!res.ok) { const b = await res.json().catch(() => ({})); toast.error(b?.error?.message ?? "Credenciales inválidas."); setErrors({ password: "Credenciales inválidas." }); return; }
    router.push(sp.get("next") || "/"); router.refresh();
  }

  function quickLogin(role: keyof typeof TEST_USERS) {
    const u = TEST_USERS[role];
    setEmail(u.email); setPassword(u.password);
    void loginCon(u.email, u.password);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setSubmitting(true); setErrors({});
    const errs: Record<string, string> = {};
    if (!email.includes("@")) errs.email = "Email inválido.";
    if (!password) errs.password = "Es obligatorio.";
    if (Object.keys(errs).length) { setErrors(errs); setSubmitting(false); return; }
    await loginCon(email, password);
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
        <div className="mt-3 space-y-2">
          <p className="text-center text-xs text-muted-foreground">Acceso rápido (usuarios de prueba)</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button type="button" variant="outline" disabled={submitting} onClick={() => quickLogin("admin")}>{TEST_USERS.admin.label}</Button>
            <Button type="button" variant="outline" disabled={submitting} onClick={() => quickLogin("vendedor")}>{TEST_USERS.vendedor.label}</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>);
}

export default function LoginPage() { return <Suspense><LoginForm /></Suspense>; }
