export type ApiErrorCode =
  | "JSON_INVALIDO" | "NO_AUTENTICADO" | "CREDENCIALES_INVALIDAS" | "SIN_PERMISO" | "NO_ENCONTRADO"
  | "CODIGO_DUPLICADO" | "DOCUMENTO_DUPLICADO" | "EMAIL_DUPLICADO" | "NOMBRE_DUPLICADO" | "CATEGORIA_EN_USO"
  | "STOCK_INSUFICIENTE" | "FACTURA_ANULADA" | "VALIDACION" | "PRODUCTO_INACTIVO" | "CUENTA_CORRIENTE_NO_HABILITADA"
  | "LIMITE_CREDITO_EXCEDIDO" | "MONTO_INSUFICIENTE" | "PAGO_SUPERA_DEUDA" | "SALDO_PENDIENTE"
  | "CONTRASENA_ACTUAL_INCORRECTA" | "OPERACION_SOBRE_SI_MISMO" | "ERROR_INTERNO";

export type CampoError = { campo: string; mensaje: string };

// Única clase de error de los servicios (10.4). status HTTP + code + message + details.
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ApiErrorCode,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
  static validacion(message = "Hay campos con errores.", details?: CampoError[]) {
    return new ApiError(422, "VALIDACION", message, details);
  }
  static noEncontrado(message = "No encontrado.") { return new ApiError(404, "NO_ENCONTRADO", message); }
}
