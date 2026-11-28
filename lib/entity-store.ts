import { useSyncExternalStore } from "react";

// Store compartido cliente: entidades ricas del chat sincronizadas con la interfaz.
export type EntityType = "producto" | "cliente" | "factura" | "pago" | "movimiento_stock" | "movimiento_cuenta" | "categoria" | "usuario" | "tablero";
const key = (type: string, id: string | number) => type + ":" + String(id);
const cache = new Map<string, unknown>();
const listeners = new Set<() => void>();

export function upsertEntity(type: EntityType, id: string | number, value: unknown) {
  cache.set(key(type, id), value);
  emit();
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("entity-updated", { detail: { type, id } }));
}
export function getEntity(type: EntityType, id: string | number) { return cache.get(key(type, id)); }
function emit() { for (const l of listeners) l(); }
function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }

export function useEntity<T>(type: EntityType, id: string | number, fallback: T | null = null): T | null {
  return useSyncExternalStore(subscribe, () => (cache.get(key(type, id)) as T | undefined) ?? fallback, () => fallback);
}

// evento para refrescar server components de Next + re-fetch de entidades
export const ENTITY_EVENT = "entity-updated";
