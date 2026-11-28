"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { PanelRight, X } from "lucide-react";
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

export function CopilotToggle() {
  const { open, toggle } = useCopilot();
  return (
    <Button
      id="copilot-toggle"
      type="button"
      variant={open ? "secondary" : "outline"}
      aria-expanded={open}
      aria-controls={open ? "copilot-panel" : undefined}
      aria-label={open ? "Ocultar copiloto" : "Mostrar copiloto"}
      onClick={toggle}
    >
      <PanelRight aria-hidden="true" />
      <span className="hidden sm:inline">Copiloto</span>
    </Button>
  );
}

export function CopilotPanel() {
  const { open, setOpen } = useCopilot();
  if (!open) return null;

  function close() {
    setOpen(false);
    document.getElementById("copilot-toggle")?.focus();
  }

  return (
    <aside
      id="copilot-panel"
      aria-labelledby="copilot-title"
      className="fixed inset-x-0 bottom-0 top-14 z-50 flex flex-col border-t bg-card lg:sticky lg:top-0 lg:z-auto lg:h-[calc(100dvh-3.5rem)] lg:w-88 lg:shrink-0 lg:self-start lg:border-t-0 lg:border-l xl:w-96 print:hidden"
      onKeyDown={(event) => { if (event.key === "Escape") close(); }}
    >
      <div className="flex shrink-0 items-center gap-3 border-b bg-muted/40 px-4 py-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
          <PanelRight aria-hidden="true" className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="copilot-title" className="text-sm font-semibold">Copiloto</h2>
          <p className="text-xs text-muted-foreground">Asistente de gestión comercial</p>
        </div>
        <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" onClick={close} aria-label="Cerrar copiloto">
          <X aria-hidden="true" />
        </Button>
      </div>
      <div className="min-h-0 flex-1"><Chat /></div>
    </aside>
  );
}
