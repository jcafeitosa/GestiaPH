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

/** Formats an amount_minor value (integer COP cents) for es-CO users. Two minor digits: 150000000 is $1.500.000. */
export function formatCopMinor(amountMinor: number | null | undefined): string {
  if (amountMinor === null || amountMinor === undefined) return "—";
  return Number.isSafeInteger(amountMinor) ? COP_FORMATTER.format(amountMinor / 100) : "—";
}

/**
 * Whole pesos from the form, converted to amount_minor (pesos * 100). Only digits, no leading zero, and at most 13
 * digits so that the minor value stays a safe integer. Returns null when invalid.
 */
const COP_INPUT = /^[1-9]\d{0,12}$/;
export function parseCopInput(raw: string): number | null {
  const digits = raw.trim();
  if (!COP_INPUT.test(digits)) return null;
  const minor = Number(digits) * 100;
  return Number.isSafeInteger(minor) ? minor : null;
}
