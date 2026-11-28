import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (<div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
    <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{description ? <p className="text-sm text-muted-foreground">{description}</p> : null}</div>
    {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
  </div>);
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (<div className="rounded-lg border border-dashed p-8 text-center"><p className="font-medium">{title}</p>{description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}{action ? <div className="mt-4">{action}</div> : null}</div>);
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (<div className="rounded-lg border border-destructive/50 bg-destructive/5 p-6 text-center"><p className="text-destructive">{message}</p>{onRetry ? <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>Reintentar</Button> : null}</div>);
}

export function Loading({ rows = 5 }: { rows?: number }) {
  return (<div className="space-y-2">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>);
}

export function EstadoBadge({ estado }: { estado: string }) {
  return <Badge variant={estado === "anulada" || estado === "inactivo" || estado === "inactiva" ? "destructive" : "default"}>{estado}</Badge>;
}

export function Paginador({ page, pageSize, total, basePath, param = "page" }: { page: number; pageSize: number; total: number; basePath: string; param?: string }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  function href(p: number) { const u = new URLSearchParams(); u.set(param, String(p)); return basePath + (basePath.includes("?") ? "&" : "?") + u.toString(); }
  return (<div className="mt-4 flex items-center justify-between text-sm">
    <span className="text-muted-foreground">{total} resultado(s) · página {page} de {totalPages}</span>
    <div className="flex gap-2">
      <a className={page <= 1 ? "pointer-events-none opacity-50" : ""} href={href(page - 1)}><Button variant="outline" size="sm" disabled={page <= 1}>Anterior</Button></a>
      <a className={page >= totalPages ? "pointer-events-none opacity-50" : ""} href={href(page + 1)}><Button variant="outline" size="sm" disabled={page >= totalPages}>Siguiente</Button></a>
    </div>
  </div>);
}

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
// Campo de importe reutilizable; el usuario ingresa pesos, se exponen centavos por 'cents' en onChange.
export function MoneyField({ label, value, onChange, name }: { label: string; value: string; onChange: (v: string) => void; name?: string }) {
  return (<div className="space-y-1"><Label>{label}</Label><Input name={name} type="number" min={0} step="0.01" value={value} onChange={(e) => onChange(e.target.value)} /></div>);
}
