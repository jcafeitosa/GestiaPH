// Política del Wi-Fi de evento (M70 sección 16): ventana de validez con buffers, usuario y contraseña generados.
import { randomInt } from "node:crypto";

/** D-9: buffers por defecto de 30 min antes y después de la reserva; configurables por área (0 a 120 min). */
export const DEFAULT_BUFFER_MINUTES = 30;
export const MAX_BUFFER_MINUTES = 120;
/** Tope de sesiones simultáneas aceptado: coincide con el CHECK de la tabla. */
export const MAX_GUESTS_LIMIT = 5000;

export type EventWindow = { validFrom: Date; validUntil: Date };

function clampBuffer(minutes: unknown): number {
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) return DEFAULT_BUFFER_MINUTES;
  return Math.min(MAX_BUFFER_MINUTES, Math.max(0, Math.floor(minutes)));
}

/** Ventana de la credencial: [starts_at - buffer, ends_at + buffer]. Devuelve null si las fechas no son válidas. */
export function computeEventWindow(
  startsAt: unknown,
  endsAt: unknown,
  bufferBeforeMin?: unknown,
  bufferAfterMin?: unknown,
): EventWindow | null {
  if (typeof startsAt !== "string" || typeof endsAt !== "string") return null;
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return null;
  return {
    validFrom: new Date(start.getTime() - clampBuffer(bufferBeforeMin) * 60_000),
    validUntil: new Date(end.getTime() + clampBuffer(bufferAfterMin) * 60_000),
  };
}

/** Ocupación máxima como tope de invitados; null si falta o no es válida. */
export function parseMaxGuests(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_GUESTS_LIMIT ? value : null;
}

/** Usuario estable y único por reserva: ev- + primeros 12 hex del UUID (cumple ^[a-z0-9._-]{3,32}$). */
export function eventUsername(reservationId: string): string {
  return `ev-${reservationId.replace(/-/g, "").slice(0, 12).toLowerCase()}`;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Contraseña legible de 10 caracteres sin ambiguos (cabe en el cartel del salón). */
export function generateEventPassword(): string {
  let out = "";
  for (let i = 0; i < 10; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

export function isWithinWindow(now: Date, w: EventWindow): boolean {
  return now >= w.validFrom && now <= w.validUntil;
}
