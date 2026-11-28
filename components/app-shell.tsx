"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Settings, Boxes } from "lucide-react";
import { NavList, MobileNav } from "@/components/nav";
import { Button } from "@/components/ui/button";
import { CopilotProvider, CopilotToggle, CopilotPanel } from "@/components/chat/Copilot";

export function AppShell({ user, children }: { user: { nombre: string; email: string; rol: string }; children: React.ReactNode }) {
  const router = useRouter();
  async function logout() { await fetch("/api/auth/logout", { method: "POST" }); router.push("/login"); router.refresh(); }
  return (
    <CopilotProvider>
      <div className="flex min-h-screen">
        <aside className="hidden w-60 shrink-0 border-r bg-card md:block"><div className="px-4 py-4 font-semibold"><Boxes className="mr-1 inline h-5 w-5" />Gestión</div><NavList rol={user.rol} /></aside>
        <div className="flex flex-1 flex-col min-w-0">
          <header className="flex h-14 items-center justify-between border-b bg-card px-4">
            <div className="flex items-center gap-1"><div className="md:hidden"><MobileNav rol={user.rol} /></div><span className="font-semibold md:hidden">Gestión Comercial</span></div>
            <div className="flex items-center gap-2">
              <span className="hidden text-sm text-muted-foreground sm:inline">{user.nombre} · {user.rol}</span>
              <CopilotToggle />
              <Link href="/perfil"><Button variant="ghost" size="icon" aria-label="Perfil"><Settings className="h-4 w-4" /></Button></Link>
              <Button variant="ghost" size="icon" onClick={logout} aria-label="Salir"><LogOut className="h-4 w-4" /></Button>
            </div>
          </header>
          <div className="flex flex-1 min-h-0">
            <main className="@container min-w-0 flex-1 overflow-auto p-4 md:p-6">{children}</main>
            <CopilotPanel />
          </div>
        </div>
      </div>
    </CopilotProvider>
  );
}
