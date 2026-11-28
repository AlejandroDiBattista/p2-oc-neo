import { streamText, stepCountIs, convertToModelMessages, type UIMessage } from "ai";
import { openai } from "@ai-sdk/openai";
import { createMCPClient } from "@ai-sdk/mcp";
import { StdioMCPTransport } from "@ai-sdk/mcp/mcp-stdio";
import { requireUser } from "@/lib/auth";
import { arDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SYSTEM = `Eres el asistente de un sistema de gestión comercial (facturación, stock, clientes, cuenta corriente).
Respondes en español, conciso. Usa las herramientas MCP para consultar y modificar datos reales; nunca inventes datos.
Importes en centavos enteros; muestra formato $ 12.345,50 al usuario. Fechas ISO UTC; muestra dd/mm/aaaa hora Argentina.
Antes de acciones irreversibles (anular factura, dar de baja) confirma con el usuario. Toda operación respeta roles del usuario actual.
Cuando muestres entidades, confía en lo que devuelve la herramienta.`;

// Chat con AI SDK + MCP. Las tools vienen del MCP server (pnpm run mcp) que llama a los mismos servicios.
export async function POST(req: Request) {
  const user = await requireUser(); // sesión válida; el MCP re-verifica contra DB
  const { messages } = (await req.json()) as { messages: UIMessage[] };

  const mcp = await createMCPClient({
    transport: new StdioMCPTransport({
      command: process.platform === "win32" ? "pnpm.cmd" : "pnpm",
      args: ["run", "mcp"],
      cwd: process.cwd(),
      env: {
        ...process.env as Record<string, string>,
        // opera como el usuario conectado; MCP lo resuelve contra la DB y verifica rol
        MCP_USER_EMAIL: user.email,
      },
      stderr: "inherit",
    }),
  });

  try {
    const tools = await mcp.tools();
    const result = streamText({
      model: openai(process.env.CHAT_MODEL ?? "gpt-6.2-sol"),
      system: `${SYSTEM}
Hoy en Argentina es ${arDate(Date.now())}. Para el total de ventas del mes actual o de hoy, usa la herramienta tablero y su importe del período correspondiente. Para una consulta de totales, devuelve el resultado sin enumerar las facturas.`,
      messages: await convertToModelMessages(messages),
      tools,
      stopWhen: stepCountIs(10),
      onFinish: async () => { try { await mcp.close(); } catch { /* noop */ } },
      onError: async () => { try { await mcp.close(); } catch { /* noop */ } },
    });
    return result.toUIMessageStreamResponse();
  } catch (err) {
    try { await mcp.close(); } catch { /* noop */ }
    throw err;
  }
}
