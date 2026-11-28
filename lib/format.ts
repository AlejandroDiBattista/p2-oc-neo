// Formatos locales únicos (10.6). Moneda $ 12.345,50; fechas dd/mm/aaaa; hora de Argentina.
// Importes SIEMPRE enteros en centavos (regla 10). Nunca coma flotante.

const CENTAVOS = 100;
export function aPesos(centavos: number): number { return centavos / CENTAVOS; }
export function aCentavos(pesos: number): number { return Math.round(pesos * CENTAVOS); }

// Moneda argentina: $ 12.345,50
export function money(centavos: number | null | undefined): string {
  if (centavos == null) return "-";
  const neg = centavos < 0;
  const abs = Math.abs(Math.trunc(centavos));
  const pesos = Math.floor(abs / CENTAVOS);
  const cent = abs % CENTAVOS;
  const pesosStr = pesos.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sign = neg ? "-" : "";
  return `${sign}$ ${pesosStr},${cent.toString().padStart(2, "0")}`;
}

// Fecha dd/mm/aaaa en hora de Argentina (UTC-3, sin DST)
const AR_OFFSET_MS = -3 * 60 * 60 * 1000;
export function arDate(ms: number | null | undefined): string {
  if (ms == null) return "-";
  const d = new Date(ms + AR_OFFSET_MS);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
export function arDateTime(ms: number | null | undefined): string {
  if (ms == null) return "-";
  const d = new Date(ms + AR_OFFSET_MS);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${mi}`;
}
// Fecha + hora ISO 8601 UTC para la API
export function isoUtc(ms: number | null | undefined): string | null {
  if (ms == null) return null;
  return new Date(ms).toISOString();
}

// 'AAAA-MM-DD' interpretado en hora de Argentina -> ms UTC (sección 11.1)
export function arDayStartMs(dia: string): number {
  return Date.parse(dia + "T00:00:00-03:00");
}
export function arDayEndMs(dia: string): number {
  return Date.parse(dia + "T23:59:59.999-03:00");
}

// Normaliza documento: solo dígitos para unicidad y búsqueda (RF-C1, 11.5)
export function normDoc(s: string): string { return s.replace(/\D+/g, ""); }

// Número de factura PPPP-NNNNNNNN (regla 4)
export function numeroFormateado(puntoVenta: number, numero: number): string {
  return String(puntoVenta).padStart(4, "0") + "-" + String(numero).padStart(8, "0");
}
// Número de recibo R PPPP-NNNNNNNN (regla 4)
export function numeroRecibo(puntoVenta: number, numero: number): string {
  return "R " + String(puntoVenta).padStart(4, "0") + "-" + String(numero).padStart(8, "0");
}
