"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, Receipt, Package, Users, UserCog, Menu, X, MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Inicio", icon: LayoutDashboard, adminOnly: false },
  { href: "/ventas", label: "Ventas", icon: Receipt, adminOnly: false },
  { href: "/productos", label: "Productos", icon: Package, adminOnly: false },
  { href: "/clientes", label: "Clientes", icon: Users, adminOnly: false },
  { href: "/usuarios", label: "Usuarios", icon: UserCog, adminOnly: true },
  { href: "/chat", label: "Chat", icon: MessagesSquare, adminOnly: false },
];

export function NavList({ rol, onNavigate }: { rol: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const visible = items.filter((i) => !i.adminOnly || rol === "admin");
  const isActive = (href: string) => href === "/" ? pathname === "/" : pathname.startsWith(href);
  return (
    <nav className="flex flex-col gap-1 p-2">
      {visible.map((i) => (
        <Link key={i.href} href={i.href} onClick={onNavigate}
          className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
            isActive(i.href) ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground")}>
          <i.icon className="h-4 w-4" /> {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNav({ rol }: { rol: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <Button variant="ghost" size="icon" onClick={() => setOpen(!open)} aria-label="Menú">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</Button>
      {open && <div className="absolute left-0 top-14 z-40 w-60 border-b border-r bg-card shadow"><NavList rol={rol} onNavigate={() => setOpen(false)} /></div>}
    </div>
  );
}
