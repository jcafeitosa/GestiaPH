import type { Tone } from "@/lib/status-tones.ts";
import { consejoEs } from "@/locales/es-CO/consejo.ts";

const t = consejoEs.obligaciones;
const DAY_MS = 86_400_000;
const WARNING_WINDOW_DAYS = 30;

/** Today's calendar date in Bogotá, as AAAA-MM-DD. */
export function todayInBogota(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Whole days from `from` to `dueDate` (both AAAA-MM-DD), computed at UTC midnight to avoid DST drift. */
export function daysUntil(from: string, dueDate: string): number {
  return Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function dueStatus(days: number): { tone: Tone; label: string } {
  if (days < 0) return { tone: "danger", label: t.overdue(-days) };
  if (days === 0) return { tone: "warning", label: t.dueToday };
  if (days <= WARNING_WINDOW_DAYS) return { tone: "warning", label: t.dueIn(days) };
  return { tone: "neutral", label: t.dueIn(days) };
}

/** AAAA-MM-DD to a local Date at midnight, so calendar day matching uses the same day. */
export function parseDueDate(dueDate: string): Date {
  const [year, month, day] = dueDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** AAAA-MM of a local Date. */
export function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** Short month label for an AAAA-MM key, e.g. "nov 2026". */
export function monthLabel(monthKey: string): string {
  return new Intl.DateTimeFormat("es-CO", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${monthKey}-01T00:00:00Z`),
  );
}
