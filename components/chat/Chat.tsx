"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart } from "ai";
import { Button } from "@/components/ui/button"; import { Input } from "@/components/ui/input"; import { Card, CardContent } from "@/components/ui/card"; import { ScrollArea } from "@/components/ui/scroll-area";
import { ProductoCard, ClienteCard, FacturaCard, PagoCard, MovimientoStockCard, CategoriaCard, UsuarioCard, TableroCard, syncFromTool, unwrapMcp } from "@/components/chat/entities";

export function Chat() {
  const router = useRouter();
  const { messages, sendMessage, status, error } = useChat({ transport: new DefaultChatTransport({ api: "/api/chat" }) });
  const [input, setInput] = useState(""); const scrollRef = useRef<HTMLDivElement>(null);
  const busy = status === "streaming" || status === "submitted";

  // sincronizar entidades ricas + refrescar interfaz tras mutaciones
  useEffect(() => {
    let mutated = false;
    for (const m of messages) {
      for (const part of m.parts as any[]) {
        if (isToolUIPart(part)) {
          const output = (part as any).output;
          if ((part as any).state === "output-available" || output !== undefined) {
            const name = (part as any).toolName ?? part.type.replace(/^tool-/, "");
            const didMutate = syncFromTool(name, output);
            mutated = mutated || didMutate;
          }
        }
      }
    }
    if (mutated) router.refresh();
  }, [messages, router]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages]);
  useEffect(() => { const h = () => router.refresh(); window.addEventListener("entity-updated", h); return () => window.removeEventListener("entity-updated", h); }, [router]);

  function onSubmit(e: React.FormEvent) { e.preventDefault(); const text = input.trim(); if (!text || busy) return; sendMessage({ text }); setInput(""); }

  return (<div className="flex h-[calc(100vh-9rem)] flex-col">
    <Card className="flex flex-1 flex-col overflow-hidden"><CardContent className="flex-1 overflow-hidden p-0">
      <ScrollArea className="h-full"><div ref={scrollRef} className="space-y-3 p-4">
        {messages.length === 0 ? <p className="text-sm text-muted-foreground">Preguntale lo que quieras: "¿qué productos están bajo mínimo?", "emití una venta…", "saldo de Mariana", "mostrame el tablero". Usa todas las funciones vía MCP.</p> : null}
        {messages.map((m) => (
          <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div className={m.role === "user" ? "max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground" : "max-w-[95%] rounded-lg bg-muted px-3 py-2 text-sm"}>
              {(m.parts as any[]).map((part, i) => renderPart(part, m.role, i))}
            </div>
          </div>
        ))}
        {busy ? <p className="text-sm text-muted-foreground">…</p> : null}
        {error ? <p className="text-sm text-destructive">Error: {error.message}</p> : null}
      </div></ScrollArea>
    </CardContent></Card>
    <form onSubmit={onSubmit} className="mt-2 flex gap-2"><Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Escribí tu pedido…" disabled={busy} /><Button type="submit" disabled={busy || !input.trim()}>Enviar</Button></form>
  </div>);
}

function renderPart(part: any, role: string, i: number) {
  if (part.type === "text") return <p key={i} className="whitespace-pre-wrap">{part.text}</p>;
  if (isToolUIPart(part)) {
    const name = (part as any).toolName ?? part.type.replace(/^tool-/, "");
    const output = part.output;
    if (part.state === "output-error") return <p key={i} className="text-sm text-destructive">⚠ {name}: {part.errorText ?? "error"}</p>;
    if (output === undefined) return <p key={i} className="text-xs text-muted-foreground">… {name}</p>;
    return <div key={i}>{renderTool(name, unwrapMcp(output))}</div>;
  }
  return null;
}

function renderTool(name: string, output: any) {
  if (name === "tablero") return <TableroCard t={output} />;
  if (name === "crear_factura" || name === "obtener_factura" || name === "anular_factura") return <FacturaCard f={output} />;
  if (name === "listar_facturas") return <div>{(output.data ?? []).map((f: any) => <FacturaCard key={f.id} f={f} />)}{output.totalEmitido != null ? <p className="text-xs">Total emitido: (centavos) {output.totalEmitido}</p> : null}</div>;
  if (name === "registrar_pago" || name === "obtener_pago") return <PagoCard p={output} />;
  if (name === "registrar_movimiento_stock") return <MovimientoStockCard m={output} />;
  if (name === "listar_movimientos_stock") return <div>{(output.data ?? []).map((m: any) => <MovimientoStockCard key={m.id} m={m} />)}</div>;
  if (name === "obtener_producto" || name === "crear_producto" || name === "actualizar_producto") return <ProductoCard p={output} />;
  if (name === "listar_productos") return <div>{(output.data ?? []).map((p: any) => <ProductoCard key={p.id} p={p} />)}</div>;
  if (name === "obtener_cliente" || name === "crear_cliente" || name === "actualizar_cliente") return <ClienteCard c={output} />;
  if (name === "listar_clientes") return <div>{(output.data ?? []).map((c: any) => <ClienteCard key={c.id} c={c} />)}{output.totalAdeudado != null ? <p className="text-xs">Total adeudado: {output.totalAdeudado}</p> : null}</div>;
  if (name === "cuenta_corriente") return <div><p className="text-sm font-medium">{output.cliente?.nombre} · saldo {output.saldo}</p>{(output.movimientos ?? []).slice(0, 10).map((m: any, k: number) => <p key={k} className="text-xs">{m.tipo} {m.importe} → {m.saldo} · {m.descripcion}</p>)}</div>;
  if (name === "listar_categorias") return <div className="flex flex-wrap gap-1">{(Array.isArray(output) ? output : []).map((c: any) => <CategoriaCard key={c.id} c={c} />)}</div>;
  if (name.startsWith("crear_usuario") || name === "actualizar_usuario" || name === "listar_usuarios") { const arr = output.data ?? output; return <div>{(Array.isArray(arr) ? arr : [arr]).map((u: any) => <UsuarioCard key={u.id} u={u} />)}</div>; }
  if (name === "proximo_numero") return <p className="text-sm">Próximo: {output.numeroFormateado}</p>;
  if (name === "reset_password") return <p className="text-sm">Contraseña temporal: {output.passwordTemporal}</p>;
  return <pre className="max-h-48 overflow-auto rounded bg-background p-2 text-xs">{JSON.stringify(output, null, 2)}</pre>;
}
