#!/usr/bin/env node
/* eslint-disable no-console */
// MCP adapter (sección 10.1/10.3): otro adaptador fino que llama a los MISMOS servicios.
// No contiene reglas de negocio; cada servicio valida con Zod y verifica permiso.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { eq } from "drizzle-orm";
import { db } from "./lib/db";
import { usuarios } from "./lib/db/schema";
import type { AuthUser } from "./lib/auth";
import { ApiError } from "./lib/api-error";

import * as productos from "./lib/services/productos";
import * as categorias from "./lib/services/categorias";
import * as stock from "./lib/services/movimientosStock";
import * as clientes from "./lib/services/clientes";
import * as pagos from "./lib/services/pagos";
import * as facturas from "./lib/services/facturas";
import * as tableroSvc from "./lib/services/tablero";
import * as usuariosSvc from "./lib/services/usuarios";

// El usuario se resuelve contra la base de datos en cada llamada (10.5).
const MCP_USER_EMAIL = process.env.MCP_USER_EMAIL ?? "admin@ferreteria.test";

async function resolveUser(): Promise<AuthUser> {
  const rows = await db.select().from(usuarios).where(eq(usuarios.email, MCP_USER_EMAIL)).limit(1);
  const u = rows[0];
  if (!u || !u.activo) throw new ApiError(401, "NO_AUTENTICADO", "Usuario MCP no válido o inactivo.");
  return { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, activo: u.activo };
}

const obj = { type: "object" as const };
const TOOLS = [
  // Productos y categorías
  { name: "listar_productos", description: "Lista paginada de productos.", inputSchema: { ...obj, properties: { q: { type: "string" }, categoriaId: { type: "number" }, bajoMinimo: { type: "boolean" }, activo: { type: "string" }, page: { type: "number" }, pageSize: { type: "number" } } } },
  { name: "obtener_producto", description: "Un producto por id.", inputSchema: { ...obj, properties: { id: { type: "number" } }, required: ["id"] } },
  { name: "crear_producto", description: "(admin) Alta de producto; stock inicial como ingreso.", inputSchema: { ...obj, properties: { codigo: { type: "string" }, descripcion: { type: "string" }, categoriaId: { type: "number" }, precio: { type: "number" }, stockMinimo: { type: "number" }, stockInicial: { type: "number" } }, required: ["codigo", "descripcion", "categoriaId", "precio"] } },
  { name: "actualizar_producto", description: "(admin) Edición/baja lógica. NO acepta existencia.", inputSchema: { ...obj, properties: { id: { type: "number" }, data: obj }, required: ["id", "data"] } },
  { name: "registrar_movimiento_stock", description: "(admin) Ingreso/egreso manual.", inputSchema: { ...obj, properties: { productoId: { type: "number" }, data: obj }, required: ["productoId", "data"] } },
  { name: "listar_movimientos_stock", description: "Historial de stock.", inputSchema: { ...obj, properties: { productoId: { type: "number" }, tipo: { type: "string" }, desde: { type: "string" }, hasta: { type: "string" }, page: { type: "number" }, pageSize: { type: "number" } } } },
  { name: "listar_categorias", description: "Categorías activas.", inputSchema: obj },
  { name: "crear_categoria", description: "(admin)", inputSchema: { ...obj, properties: { nombre: { type: "string" } }, required: ["nombre"] } },
  { name: "actualizar_categoria", description: "(admin)", inputSchema: { ...obj, properties: { id: { type: "number" }, data: obj }, required: ["id", "data"] } },
  // Clientes, cuenta corriente, pagos
  { name: "listar_clientes", description: "Lista paginada con saldo.", inputSchema: { ...obj, properties: { q: { type: "string" }, conDeuda: { type: "boolean" }, orden: { type: "string" }, page: { type: "number" }, pageSize: { type: "number" } } } },
  { name: "obtener_cliente", description: "Ficha + últimas facturas.", inputSchema: { ...obj, properties: { id: { type: "number" } }, required: ["id"] } },
  { name: "crear_cliente", description: "Alta de cliente.", inputSchema: { ...obj, properties: { tipoDoc: { type: "string" }, nroDoc: { type: "string" }, nombre: { type: "string" }, domicilio: { type: "string" }, telefono: { type: "string" }, email: { type: "string" }, cuentaCorriente: { type: "boolean" }, limiteCredito: { type: "number" } }, required: ["tipoDoc", "nroDoc", "nombre"] } },
  { name: "actualizar_cliente", description: "Edición/baja lógica.", inputSchema: { ...obj, properties: { id: { type: "number" }, data: obj }, required: ["id", "data"] } },
  { name: "cuenta_corriente", description: "Movimientos cronológicos con saldo.", inputSchema: { ...obj, properties: { id: { type: "number" }, desde: { type: "string" }, hasta: { type: "string" } }, required: ["id"] } },
  { name: "registrar_pago", description: "Pago a cuenta + recibo.", inputSchema: { ...obj, properties: { clienteId: { type: "number" }, data: obj }, required: ["clienteId", "data"] } },
  { name: "obtener_pago", description: "Recibo por id.", inputSchema: { ...obj, properties: { id: { type: "number" } }, required: ["id"] } },
  // Facturas
  { name: "crear_factura", description: "Emitir factura en una transacción. Sin precios.", inputSchema: { ...obj, properties: { clienteId: { type: ["number", "null"] }, items: { type: "array" }, pago: obj }, required: ["clienteId", "items", "pago"] } },
  { name: "listar_facturas", description: "Listado con filtros + totalEmitido.", inputSchema: { ...obj, properties: { q: { type: "string" }, desde: { type: "string" }, hasta: { type: "string" }, clienteId: { type: "number" }, vendedorId: { type: "number" }, forma: { type: "string" }, estado: { type: "string" }, page: { type: "number" }, pageSize: { type: "number" } } } },
  { name: "obtener_factura", description: "Factura completa.", inputSchema: { ...obj, properties: { id: { type: "number" } }, required: ["id"] } },
  { name: "proximo_numero", description: "Próximo número informativo.", inputSchema: obj },
  { name: "anular_factura", description: "(admin) Anulación con motivo; revierte stock y saldo.", inputSchema: { ...obj, properties: { id: { type: "number" }, motivo: { type: "string" } }, required: ["id", "motivo"] } },
  // Tablero
  { name: "tablero", description: "Indicadores + gráficos del inicio.", inputSchema: obj },
  // Usuarios (admin)
  { name: "listar_usuarios", description: "(admin)", inputSchema: { ...obj, properties: { q: { type: "string" }, activo: { type: "boolean" }, page: { type: "number" }, pageSize: { type: "number" } } } },
  { name: "crear_usuario", description: "(admin)", inputSchema: { ...obj, properties: { nombre: { type: "string" }, email: { type: "string" }, rol: { type: "string" }, password: { type: "string" } }, required: ["nombre", "email", "rol", "password"] } },
  { name: "actualizar_usuario", description: "(admin)", inputSchema: { ...obj, properties: { id: { type: "number" }, data: obj }, required: ["id", "data"] } },
  { name: "reset_password", description: "(admin) Contraseña temporal.", inputSchema: { ...obj, properties: { id: { type: "number" } }, required: ["id"] } },
  { name: "cambiar_password", description: "Cambiar la propia contraseña.", inputSchema: { ...obj, properties: { actual: { type: "string" }, nueva: { type: "string" } }, required: ["actual", "nueva"] } },
];

async function dispatch(name: string, args: Record<string, unknown>, user: AuthUser): Promise<unknown> {
  const a = args ?? {};
  switch (name) {
    case "listar_productos": return productos.listarProductos(user, a as never);
    case "obtener_producto": return productos.obtenerProducto(user, Number(a.id));
    case "crear_producto": return productos.crearProducto(user, a);
    case "actualizar_producto": return productos.actualizarProducto(user, Number(a.id), a.data);
    case "registrar_movimiento_stock": return productos.registrarMovimiento(user, Number(a.productoId), a.data);
    case "listar_movimientos_stock": return stock.listarMovimientosStock(user, a as never);
    case "listar_categorias": return categorias.listarCategorias(user);
    case "crear_categoria": return categorias.crearCategoria(user, a);
    case "actualizar_categoria": return categorias.actualizarCategoria(user, Number(a.id), a.data);
    case "listar_clientes": return clientes.listarClientes(user, a as never);
    case "obtener_cliente": return clientes.obtenerCliente(user, Number(a.id));
    case "crear_cliente": return clientes.crearCliente(user, a);
    case "actualizar_cliente": return clientes.actualizarCliente(user, Number(a.id), a.data);
    case "cuenta_corriente": return clientes.cuentaCorriente(user, Number(a.id), a as never);
    case "registrar_pago": return pagos.registrarPago(user, Number(a.clienteId), a.data);
    case "obtener_pago": return pagos.obtenerPago(user, Number(a.id));
    case "crear_factura": return facturas.crearFactura(user, a);
    case "listar_facturas": return facturas.listarFacturas(user, a as never);
    case "obtener_factura": return facturas.obtenerFactura(user, Number(a.id));
    case "proximo_numero": return facturas.proximoNumero(user);
    case "anular_factura": return facturas.anularFactura(user, Number(a.id), { motivo: a.motivo });
    case "tablero": return tableroSvc.tablero(user);
    case "listar_usuarios": return usuariosSvc.listarUsuarios(user, a as never);
    case "crear_usuario": return usuariosSvc.crearUsuario(user, a);
    case "actualizar_usuario": return usuariosSvc.actualizarUsuario(user, Number(a.id), a.data);
    case "reset_password": return usuariosSvc.resetPassword(user, Number(a.id));
    case "cambiar_password": return usuariosSvc.cambiarPassword(user, a);
    default: throw new ApiError(404, "NO_ENCONTRADO", "Tool no encontrada: " + name);
  }
}

const server = new Server({ name: "gestion-comercial", version: "1.0.0" }, { capabilities: { tools: {} } });

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  try {
    const user = await resolveUser();
    const result = await dispatch(req.params.name, (req.params.arguments ?? {}) as Record<string, unknown>, user);
    return { content: [{ type: "text", text: JSON.stringify(result ?? null, null, 2) }] };
  } catch (err) {
    const e = err instanceof ApiError ? { code: err.code, message: err.message, details: err.details } : { code: "ERROR_INTERNO", message: err instanceof Error ? err.message : String(err) };
    return { content: [{ type: "text", text: JSON.stringify({ error: e }, null, 2) }], isError: true };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP gestion-comercial listo (stdio).");
}
main().catch((e) => { console.error(e); process.exit(1); });
