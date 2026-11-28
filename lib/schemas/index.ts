import { z } from "zod";

// ===================== Utilidades =====================
// Importes siempre enteros en centavos (regla 10; sección 11.1). Nunca decimales.
const centavos = z.number().int();
const noNegativoCentavos = centavos.nonnegative();

// ===================== Autenticación / Usuarios =====================
export const ROL = z.enum(["admin", "vendedor"]);
export type Rol = z.infer<typeof ROL>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email inválido."),
  password: z.string().min(1, "Es obligatorio."),
}).strict();

export const passwordChangeSchema = z.object({
  actual: z.string().min(1, "Es obligatorio."),
  nueva: z.string().min(8, "Mínimo 8 caracteres."),
}).strict();

export const usuarioCreateSchema = z.object({
  nombre: z.string().trim().min(1, "Es obligatorio."),
  email: z.string().trim().toLowerCase().email("Email inválido."),
  rol: ROL,
  password: z.string().min(8, "Mínimo 8 caracteres."),
}).strict();

// Esquemas de edición rechazan campos no previstos (10.4)
export const usuarioUpdateSchema = z.object({
  nombre: z.string().trim().min(1, "Es obligatorio.").optional(),
  email: z.string().trim().toLowerCase().email("Email inválido.").optional(),
  rol: ROL.optional(),
  activo: z.boolean().optional(),
}).strict();

// ===================== Categorías =====================
export const categoriaCreateSchema = z.object({
  nombre: z.string().trim().min(1, "Es obligatorio."),
}).strict();

export const categoriaUpdateSchema = z.object({
  nombre: z.string().trim().min(1, "Es obligatorio.").optional(),
  activa: z.boolean().optional(),
}).strict();

// ===================== Productos =====================
// 'existencia' NO se acepta en POST ni PATCH (11.4); el stock inicial se carga como ingreso.
export const productoCreateSchema = z.object({
  codigo: z.string().trim().min(1, "Es obligatorio."),
  descripcion: z.string().trim().min(1, "Es obligatorio."),
  categoriaId: z.number().int().positive(),
  precio: noNegativoCentavos,
  stockMinimo: z.number().int().nonnegative().default(0),
  stockInicial: z.number().int().nonnegative().optional(),
}).strict();

export const productoUpdateSchema = z.object({
  codigo: z.string().trim().min(1, "Es obligatorio.").optional(),
  descripcion: z.string().trim().min(1, "Es obligatorio.").optional(),
  categoriaId: z.number().int().positive().optional(),
  precio: noNegativoCentavos.optional(),
  stockMinimo: z.number().int().nonnegative().optional(),
  activo: z.boolean().optional(),
}).strict();

// Movimientos manuales de stock (RF-P4, RF-P5, 11.4)
export const MOTIVO_INGRESO = ["Reposición", "Stock inicial", "Devolución de cliente"] as const;
export const MOTIVO_EGRESO = ["Rotura", "Vencimiento", "Ajuste de inventario", "Uso interno"] as const;

export const movimientoStockSchema = z.object({
  tipo: z.enum(["ingreso", "egreso"]),
  cantidad: z.number().int().positive("Cantidad mayor que cero."),
  motivo: z.string().min(1, "Es obligatorio."),
  observacion: z.string().trim().optional(),
}).strict().superRefine((val, ctx) => {
  const permitidos: readonly string[] = val.tipo === "ingreso" ? MOTIVO_INGRESO : MOTIVO_EGRESO;
  if (!permitidos.includes(val.motivo)) {
    ctx.addIssue({ code: "custom", path: ["motivo"], message: "Motivo no válido para este tipo." });
  }
});

// ===================== Clientes =====================
export const TIPO_DOC = z.enum(["DNI", "CUIT"]);

export const clienteCreateSchema = z.object({
  tipoDoc: TIPO_DOC,
  nroDoc: z.string().trim().min(1, "Es obligatorio."),
  nombre: z.string().trim().min(1, "Es obligatorio."),
  domicilio: z.string().trim().optional(),
  telefono: z.string().trim().optional(),
  email: z.string().trim().toLowerCase().email("Email inválido.").optional().or(z.literal("")),
  cuentaCorriente: z.boolean().optional(),
  limiteCredito: noNegativoCentavos.nullable().optional(),
}).strict();

export const clienteUpdateSchema = z.object({
  tipoDoc: TIPO_DOC.optional(),
  nroDoc: z.string().trim().min(1, "Es obligatorio.").optional(),
  nombre: z.string().trim().min(1, "Es obligatorio.").optional(),
  domicilio: z.string().trim().nullable().optional(),
  telefono: z.string().trim().nullable().optional(),
  email: z.string().trim().toLowerCase().email("Email inválido.").nullable().optional().or(z.literal("")),
  cuentaCorriente: z.boolean().optional(),
  limiteCredito: noNegativoCentavos.nullable().optional(),
  activo: z.boolean().optional(),
}).strict();

// ===================== Pagos =====================
export const MEDIO_PAGO = z.enum(["efectivo", "transferencia", "tarjeta_debito"]);
export const pagoSchema = z.object({
  importe: centavos.positive("Importe mayor que cero."),
  medio: MEDIO_PAGO,
  observacion: z.string().trim().optional(),
}).strict();

// ===================== Facturas =====================
const itemVentaSchema = z.object({
  productoId: z.number().int().positive(),
  cantidad: z.number().int().positive("Cantidad mayor que cero."),
}).strict();

const tarjetaSchema = z.object({
  tipo: z.enum(["debito", "credito"]),
  marca: z.string().trim().min(1, "Es obligatorio."),
  ultimos4: z.string().regex(/^[0-9]{4}$/, "Exactamente 4 dígitos."),
}).strict(); // 'numero' completo NO está permitido -> se rechaza (regla 9, 10.4)

export const pagoVentaSchema = z.discriminatedUnion("forma", [
  z.object({
    forma: z.literal("contado"),
    montoRecibido: centavos.nonnegative().optional(),
  }).strict(),
  z.object({
    forma: z.literal("tarjeta"),
    tarjeta: tarjetaSchema,
  }).strict(),
  z.object({
    forma: z.literal("cuenta_corriente"),
  }).strict(),
]);

export const facturaCreateSchema = z.object({
  clienteId: z.number().int().positive().nullable(),
  items: z.array(itemVentaSchema).min(1, "Al menos un ítem."),
  pago: pagoVentaSchema,
}).strict().superRefine((val, ctx) => {
  // sin productos repetidos (11.6)
  const ids = val.items.map((i) => i.productoId);
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({ code: "custom", path: ["items"], message: "Productos repetidos." });
  }
  // consumidor final no compra en cuenta corriente (regla 6)
  if (val.pago.forma === "cuenta_corriente" && val.clienteId == null) {
    ctx.addIssue({ code: "custom", path: ["pago"], message: "Cuenta corriente requiere cliente registrado." });
  }
});

export const anulacionSchema = z.object({
  motivo: z.string().trim().min(1, "El motivo es obligatorio."),
}).strict();

export type FacturaCreate = z.infer<typeof facturaCreateSchema>;
