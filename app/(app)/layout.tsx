import { AppShell } from "@/components/app-shell";
import { requirePageUser } from "@/lib/page-auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  return <AppShell user={{ nombre: user.nombre, email: user.email, rol: user.rol }}>{children}</AppShell>;
}

export const dynamic = "force-dynamic";
