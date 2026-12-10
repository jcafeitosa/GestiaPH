import { isCalendarDate } from "@/lib/format.ts";

/** Colombia has no DST: America/Bogota is always UTC-5, so a fixed offset is exact. */
const BOGOTA_OFFSET = "-05:00";
const LOCAL_DATETIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;

/** Turns a `datetime-local` value (wall clock in Bogota) into an ISO 8601 string with offset. */
export function bogotaLocalToIso(local: string): string | null {
  const match = LOCAL_DATETIME.exec(local);
  if (!match) return null;
  const [, date, hours, minutes] = match;
  if (!isCalendarDate(date) || Number(hours) > 23 || Number(minutes) > 59) return null;
  return `${date}T${hours}:${minutes}:00${BOGOTA_OFFSET}`;
}

/** True when the ISO instant is still in the future. Invalid dates count as not in the future. */
export function isFutureInstant(iso: string, now: number = Date.now()): boolean {
  const time = Date.parse(iso);
  return !Number.isNaN(time) && time > now;
}

const COP_FORMATTER = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

/** Formats a numeric(18,2) value sent as a decimal string ("1500000.00") for es-CO users. */
export function formatCop(amount: string | null | undefined): string {
  if (amount === null || amount === undefined) return "—";
  const value = Number(amount);
  return Number.isFinite(value) ? COP_FORMATTER.format(value) : "—";
}

const COP_INPUT = /^[1-9]\d{0,15}$/;

/**
 * Parses the COP input. Only whole pesos are accepted (no separators, no leading zero).
 * Returns the decimal string the API expects for numeric(18,2), or null when invalid.
 */
export function parseCopInput(raw: string): string | null {
  const digits = raw.trim();
  if (!COP_INPUT.test(digits)) return null;
  return `${digits}.00`;
}
