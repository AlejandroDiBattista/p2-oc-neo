import { sqliteTable, integer, text, uniqueIndex, index } from "drizzle-orm/sqlite-core";

export const usuarios = sqliteTable("usuarios", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nombre: text("nombre").notNull(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  rol: text("rol", { enum: ["admin", "vendedor"] }).notNull().default("vendedor"),
  activo: integer("activo", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
}, (t) => [uniqueIndex("usuarios_email_uq").on(t.email)]);

export const categorias = sqliteTable("categorias", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nombre: text("nombre").notNull(),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
}, (t) => [uniqueIndex("categorias_nombre_uq").on(t.nombre)]);

export const productos = sqliteTable("productos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  codigo: text("codigo").notNull(),
  descripcion: text("descripcion").notNull(),
  categoriaId: integer("categoria_id").notNull().references(() => categorias.id),
  precio: integer("precio").notNull(),
  existencia: integer("existencia").notNull().default(0),
  stockMinimo: integer("stock_minimo").notNull().default(0),
  activo: integer("activo", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
}, (t) => [uniqueIndex("productos_codigo_uq").on(t.codigo), index("productos_categoria_idx").on(t.categoriaId)]);

export const clientes = sqliteTable("clientes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tipoDoc: text("tipo_doc", { enum: ["DNI", "CUIT"] }).notNull(),
  nroDoc: text("nro_doc").notNull(),
  nroDocNorm: text("nro_doc_norm").notNull(),
  nombre: text("nombre").notNull(),
  domicilio: text("domicilio"),
  telefono: text("telefono"),
  email: text("email"),
  cuentaCorriente: integer("cuenta_corriente", { mode: "boolean" }).notNull().default(false),
  limiteCredito: integer("limite_credito"),
  activo: integer("activo", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
}, (t) => [uniqueIndex("clientes_doc_uq").on(t.nroDocNorm)]);

export const facturas = sqliteTable("facturas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  puntoVenta: integer("punto_venta").notNull().default(1),
  numero: integer("numero").notNull(),
  numeroFormateado: text("numero_formateado").notNull(),
  fecha: integer("fecha", { mode: "number" }).notNull(),
  total: integer("total").notNull(),
  formaPago: text("forma_pago", { enum: ["contado", "tarjeta", "cuenta_corriente"] }).notNull(),
  clienteId: integer("cliente_id").references(() => clientes.id),
  vendedorId: integer("vendedor_id").notNull().references(() => usuarios.id),
  estado: text("estado", { enum: ["emitida", "anulada"] }).notNull().default("emitida"),
  montoRecibido: integer("monto_recibido"),
  tarjetaTipo: text("tarjeta_tipo", { enum: ["debito", "credito"] }),
  tarjetaMarca: text("tarjeta_marca"),
  tarjetaUltimos4: text("tarjeta_ultimos4"),
  anulacionFecha: integer("anulacion_fecha", { mode: "number" }),
  anulacionUsuarioId: integer("anulacion_usuario_id").references(() => usuarios.id),
  anulacionMotivo: text("anulacion_motivo"),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
}, (t) => [uniqueIndex("facturas_pv_num_uq").on(t.puntoVenta, t.numero), index("facturas_fecha_idx").on(t.fecha), index("facturas_cliente_idx").on(t.clienteId)]);

export const facturaItems = sqliteTable("factura_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  facturaId: integer("factura_id").notNull().references(() => facturas.id),
  productoId: integer("producto_id").notNull().references(() => productos.id),
  codigo: text("codigo").notNull(),
  descripcion: text("descripcion").notNull(),
  cantidad: integer("cantidad").notNull(),
  precioUnitario: integer("precio_unitario").notNull(),
  subtotal: integer("subtotal").notNull(),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
}, (t) => [index("factura_items_factura_idx").on(t.facturaId)]);

export const pagos = sqliteTable("pagos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  numero: integer("numero").notNull(),
  numeroRecibo: text("numero_recibo").notNull(),
  puntoVenta: integer("punto_venta").notNull().default(1),
  fecha: integer("fecha", { mode: "number" }).notNull(),
  importe: integer("importe").notNull(),
  medio: text("medio", { enum: ["efectivo", "transferencia", "tarjeta_debito"] }).notNull(),
  observacion: text("observacion"),
  clienteId: integer("cliente_id").notNull().references(() => clientes.id),
  usuarioId: integer("usuario_id").notNull().references(() => usuarios.id),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
}, (t) => [uniqueIndex("pagos_numero_uq").on(t.numero)]);

export const movimientosStock = sqliteTable("movimientos_stock", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  productoId: integer("producto_id").notNull().references(() => productos.id),
  tipo: text("tipo", { enum: ["venta", "anulacion", "ingreso", "egreso"] }).notNull(),
  cantidad: integer("cantidad").notNull(),
  existenciaResultante: integer("existencia_resultante").notNull(),
  motivo: text("motivo"),
  referenciaFacturaId: integer("referencia_factura_id").references(() => facturas.id),
  usuarioId: integer("usuario_id").notNull().references(() => usuarios.id),
  fecha: integer("fecha", { mode: "number" }).notNull(),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
}, (t) => [index("mov_stock_producto_idx").on(t.productoId), index("mov_stock_fecha_idx").on(t.fecha)]);

export const movimientosCuenta = sqliteTable("movimientos_cuenta", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clienteId: integer("cliente_id").notNull().references(() => clientes.id),
  tipo: text("tipo", { enum: ["debito", "credito"] }).notNull(),
  importe: integer("importe").notNull(),
  fecha: integer("fecha", { mode: "number" }).notNull(),
  descripcion: text("descripcion").notNull(),
  facturaId: integer("factura_id").references(() => facturas.id),
  pagoId: integer("pago_id").references(() => pagos.id),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
}, (t) => [index("mov_cuenta_cliente_idx").on(t.clienteId), index("mov_cuenta_fecha_idx").on(t.fecha)]);

export type Usuario = typeof usuarios.$inferSelect;
export type Categoria = typeof categorias.$inferSelect;
export type Producto = typeof productos.$inferSelect;
export type Cliente = typeof clientes.$inferSelect;
export type Factura = typeof facturas.$inferSelect;
export type FacturaItem = typeof facturaItems.$inferSelect;
export type Pago = typeof pagos.$inferSelect;
export type MovimientoStock = typeof movimientosStock.$inferSelect;
export type MovimientoCuenta = typeof movimientosCuenta.$inferSelect;
