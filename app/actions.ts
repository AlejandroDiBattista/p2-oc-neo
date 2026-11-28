"use server";
// Server Actions (10.3/10.6): llaman a los MISMOS servicios que las rutas; sin reglas de negocio aquí.
import { action } from "@/lib/server-action";
import { crearProducto, actualizarProducto, registrarMovimiento } from "@/lib/services/productos";
import { crearCategoria, actualizarCategoria } from "@/lib/services/categorias";
import { crearCliente, actualizarCliente } from "@/lib/services/clientes";
import { registrarPago } from "@/lib/services/pagos";
import { crearFactura, anularFactura } from "@/lib/services/facturas";
import { crearUsuario, actualizarUsuario, resetPassword, cambiarPassword } from "@/lib/services/usuarios";

export const crearProductoAction = action(({ user, input }) => crearProducto(user, input), { roles: ["admin"] });
export const actualizarProductoAction = action(({ user, input }) => { const { id, data } = input as { id: number; data: unknown }; return actualizarProducto(user, id, data); }, { roles: ["admin"] });
export const movimientoStockAction = action(({ user, input }) => { const { productoId, data } = input as { productoId: number; data: unknown }; return registrarMovimiento(user, productoId, data); }, { roles: ["admin"] });
export const crearCategoriaAction = action(({ user, input }) => crearCategoria(user, input), { roles: ["admin"] });
export const actualizarCategoriaAction = action(({ user, input }) => { const { id, data } = input as { id: number; data: unknown }; return actualizarCategoria(user, id, data); }, { roles: ["admin"] });
export const crearClienteAction = action(({ user, input }) => crearCliente(user, input));
export const actualizarClienteAction = action(({ user, input }) => { const { id, data } = input as { id: number; data: unknown }; return actualizarCliente(user, id, data); });
export const registrarPagoAction = action(({ user, input }) => { const { clienteId, data } = input as { clienteId: number; data: unknown }; return registrarPago(user, clienteId, data); });
export const anularFacturaAction = action(({ user, input }) => { const { id, motivo } = input as { id: number; motivo: string }; return anularFactura(user, id, { motivo }); }, { roles: ["admin"] });
export const crearUsuarioAction = action(({ user, input }) => crearUsuario(user, input), { roles: ["admin"] });
export const actualizarUsuarioAction = action(({ user, input }) => { const { id, data } = input as { id: number; data: unknown }; return actualizarUsuario(user, id, data); }, { roles: ["admin"] });
export const resetPasswordAction = action(({ user, input }) => resetPassword(user, input as number), { roles: ["admin"] });
export const cambiarPasswordAction = action(({ user, input }) => cambiarPassword(user, input));
