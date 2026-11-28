"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isTextUIPart, isToolUIPart } from "ai";
import { ArrowUp, ArrowUpRight, ChartNoAxesColumnIncreasing, LoaderCircle, Package, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractMentions, MentionedEntity, EntityCollection, syncFromTool, unwrapMcp, getCollection } from "@/components/chat/entities";

const transport = new DefaultChatTransport({ api: "/api/chat" });
const suggestions = [
  { label: "Ventas del mes", prompt: "¿Cuál es el total de las ventas emitidas este mes?", icon: ChartNoAxesColumnIncreasing },
  { label: "Stock bajo", prompt: "¿Qué productos están por debajo del stock mínimo?", icon: Package },
  { label: "Saldos pendientes", prompt: "¿Cuánto adeudan en total los clientes con saldo pendiente?", icon: Wallet },
];

const COLECTION_KEYWORDS: { type: "producto" | "cliente" | "factura" | "pago" | "movimiento_stock"; re: RegExp; label: string }[] = [
  { type: "producto", re: new RegExp("producto|\u00edtem|art\u00edculo|bajo.m\u00ednimo|stock", "i"), label: "Productos" },
  { type: "factura", re: new RegExp("factura|comprobante|venta", "i"), label: "Facturas" },
  { type: "cliente", re: new RegExp("cliente|comprador", "i"), label: "Clientes" },
  { type: "pago", re: new RegExp("pago|recibo|cuenta.corriente", "i"), label: "Pagos" },
];

export function Chat() {
  const router = useRouter();
  const { messages, sendMessage, status, error } = useChat({ transport });
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const processedCalls = useRef(new Set<string>());
  const busy = status === "streaming" || status === "submitted";

  useEffect(() => {
    let mutated = false;
    for (const message of messages) {
      for (const part of message.parts) {
        if (!isToolUIPart(part) || part.state !== "output-available" || processedCalls.current.has(part.toolCallId)) continue;
        processedCalls.current.add(part.toolCallId);
        if (unwrapMcp(part.output)?.error) continue;
        mutated = syncFromTool(getToolName(part), part.output) || mutated;
      }
    }
    if (mutated) router.refresh();
  }, [messages, router]);

  useEffect(() => {
    const viewport = scrollRef.current;
    if (viewport && followLatest.current) viewport.scrollTop = viewport.scrollHeight;
  }, [messages, status]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    followLatest.current = true;
    void sendMessage({ text });
    setInput("");
  }

  function collectionForMessage(text: string) {
    for (const { type, re, label } of COLECTION_KEYWORDS) {
      if (re.test(text)) {
        const ids = getCollection(type);
        if (ids.length > 0) return { type, ids, label };
      }
    }
    return null;
  }

  const BOLD_RE = new RegExp("\\*\\*([^*\\n]+)\\*\\*");

  return (
    <div className="flex h-full flex-col">
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        tabIndex={0}
        aria-label="Conversación"
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          followLatest.current = scrollHeight - scrollTop - clientHeight < 48;
        }}
      >
        {messages.length === 0 ? (
          <div className="px-6 py-8">
            <h3 className="text-xl font-semibold tracking-tight text-balance">¿Qué necesitás consultar?</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Revisá ventas, existencias y cuentas corrientes desde acá.</p>
            <ul className="mt-6 divide-y divide-border border-y">
              {suggestions.map(({ label, prompt, icon: Icon }) => (
                <li key={label}>
                  <button
                    type="button"
                    className="group flex min-h-12 w-full items-center gap-3 px-2 text-left text-sm font-medium hover:bg-muted focus-visible:outline-ring focus-visible:-outline-offset-2"
                    onClick={() => { setInput(prompt); inputRef.current?.focus(); }}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span className="flex-1">{label}</span>
                    <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="space-y-5 px-5 py-5">
            {messages.map((message) => {
              const text = message.parts.filter(isTextUIPart).map((part) => part.text).join("\n\n").trim();
              if (!text) return null;
              const isUser = message.role === "user";
              return (
                <div key={message.id} className={isUser ? "ml-auto w-fit max-w-[88%] rounded-xl bg-muted px-3.5 py-2.5" : "min-w-0"}>
                  {!isUser && <p className="mb-1 text-xs font-semibold text-muted-foreground">Copiloto</p>}
                  <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">
                    {isUser ? text : text.split(BOLD_RE).map((segment, index) =>
                      index % 2 ? <strong key={index} className="font-semibold">{segment}</strong> : segment
                    )}
                  </p>
                  {!isUser && (
                    <div className="mt-2">
                      {extractMentions(text).map((m, i) => <MentionedEntity key={i} mention={m} />)}
                      {collectionForMessage(text) ? <EntityCollection {...collectionForMessage(text)!} /> : null}
                    </div>
                  )}
                </div>
              );
            })}
            {busy && (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                {status === "submitted" ? "Procesando tu consulta…" : "Preparando la respuesta…"}
              </p>
            )}
            {error && <p role="alert" className="text-sm text-destructive">No se pudo completar la consulta. Volvé a intentarlo.</p>}
          </div>
        )}
      </div>

      <form onSubmit={submit} className="shrink-0 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2 rounded-xl border bg-background p-1.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25">
          <Input
            ref={inputRef}
            aria-label="Mensaje para el copiloto"
            className="h-10 min-w-0 border-0 bg-transparent px-2 text-base shadow-none focus-visible:ring-0 sm:text-sm dark:bg-transparent"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Escribí tu consulta…"
          />
          <Button type="submit" size="icon" className="size-10 shrink-0" aria-label="Enviar mensaje" disabled={busy || !input.trim()}>
            <ArrowUp aria-hidden="true" />
          </Button>
        </div>
      </form>
    </div>
  );
}
