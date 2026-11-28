"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { MessagesSquare, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chat } from "@/components/chat/Chat";

type CopilotCtx = { open: boolean; setOpen: (v: boolean) => void; toggle: () => void };
const Ctx = createContext<CopilotCtx>({ open: false, setOpen: () => {}, toggle: () => {} });
const STORAGE = "copilot-open";

export function CopilotProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  // no SSR mismatch: cargar tras montar
  useEffect(() => { try { setOpen(localStorage.getItem(STORAGE) === "1"); } catch {} }, []);
  function setOpenPersist(v: boolean) { setOpen(v); try { localStorage.setItem(STORAGE, v ? "1" : "0"); } catch {} }
  return <Ctx.Provider value={{ open, setOpen: setOpenPersist, toggle: () => setOpenPersist(!open) }}>{children}</Ctx.Provider>;
}
export function useCopilot() { return useContext(Ctx); }

// Botón en la barra superior para mostrar/ocultar el copiloto (opcional).
export function CopilotToggle() {
  const { open, toggle } = useCopilot();
  return <Button variant={open ? "default" : "ghost"} size="icon" onClick={toggle} aria-label={open ? "Ocultar copiloto" : "Mostrar copiloto"} title="Copiloto"><MessagesSquare className="h-4 w-4" /></Button>;
}

// Panel derecho. Chat integrado (AI SDK + MCP). No ocupa lugar si está cerrado.
export function CopilotPanel() {
  const { open, setOpen } = useCopilot();
  if (!open) return null;
  return (
    <aside className="fixed inset-0 z-50 flex w-full flex-col border-l bg-card md:static md:z-auto md:w-96 md:shrink-0">
      <div className="flex h-12 shrink-0 items-center justify-between border-b px-3"><span className="text-sm font-semibold">Copiloto</span><Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Cerrar"><X className="h-4 w-4" /></Button></div>
      <div className="min-h-0 flex-1"><Chat /></div>
    </aside>
  );
}
