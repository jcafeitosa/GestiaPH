import { esCO } from "../locales/es-CO.ts";

const BOGOTA = "America/Bogota";

/** Accepted month period: AAAA-MM with a valid month. Shared by the input `pattern` and the submit guard. */
export const PERIOD_PATTERN = "[0-9]{4}-(0[1-9]|1[0-2])";
export const PERIOD_REGEX = new RegExp(`^${PERIOD_PATTERN}$`);

const periodFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: BOGOTA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Current month as AAAA-MM in the copropiedad's time zone. */
export function currentPeriodInBogota(now: Date = new Date()): string {
  return periodFormatter.format(now).slice(0, 7);
}

const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: BOGOTA,
  dateStyle: "medium",
  timeStyle: "short",
});

/** Formats an ISO timestamp for es-CO users; invalid input yields the es-CO fallback. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return esCO.common.dateUnavailable;
  return dateTimeFormatter.format(date);
}

/** True for a real AAAA-MM-DD calendar date (rejects e.g. 2026-02-31). */
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Date-only values are calendar dates: format in UTC so they do not shift a day.
const dateOnlyFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  dateStyle: "medium",
});

/** Formats an AAAA-MM-DD calendar date for es-CO users; invalid input yields the es-CO fallback. */
export function formatDateOnly(isoDate: string): string {
  if (!isCalendarDate(isoDate)) return esCO.common.dateUnavailable;
  return dateOnlyFormatter.format(new Date(`${isoDate}T00:00:00Z`));
}
