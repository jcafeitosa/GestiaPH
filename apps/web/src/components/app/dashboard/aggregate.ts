/** America/Bogota is UTC-5 all year (no DST), so a fixed offset gives exact Bogotá calendar keys. */
const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000;

export type DateInput = Date | string | number;

function toTime(input: DateInput): number {
  return input instanceof Date ? input.getTime() : new Date(input).getTime();
}

function toDayKey(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** AAAA-MM-DD of the Bogotá calendar day containing the instant. */
export function bogotaDayKey(input: DateInput): string {
  return toDayKey(toTime(input) - BOGOTA_OFFSET_MS);
}

/** AAAA-MM-DD of the Monday starting the Bogotá week containing the instant. */
export function bogotaWeekKey(input: DateInput): string {
  const date = new Date(`${bogotaDayKey(input)}T00:00:00Z`);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return toDayKey(date.getTime());
}

/** AAAA-MM of the Bogotá month containing the instant. */
export function bogotaMonthKey(input: DateInput): string {
  return bogotaDayKey(input).slice(0, 7);
}

/** Counts items per key. Insertion order of the first occurrence is kept. */
export function countBy<T>(items: readonly T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const k = key(item);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
}

function groupByPeriod<T>(
  items: readonly T[],
  getDate: (item: T) => DateInput,
  periodKey: (input: DateInput) => string,
  getValue?: (item: T) => number,
): Map<string, number> {
  const sums = new Map<string, number>();
  for (const item of items) {
    const key = periodKey(getDate(item));
    sums.set(key, (sums.get(key) ?? 0) + (getValue ? getValue(item) : 1));
  }
  // Keys are ISO-formatted, so plain string comparison sorts them chronologically.
  return new Map([...sums].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/**
 * Sums `getValue` (or counts items when omitted) per Bogotá day.
 * Returns a Map sorted by AAAA-MM-DD. Days without items are absent; the caller fills gaps if needed.
 */
export function groupByDay<T>(
  items: readonly T[],
  getDate: (item: T) => DateInput,
  getValue?: (item: T) => number,
): Map<string, number> {
  return groupByPeriod(items, getDate, bogotaDayKey, getValue);
}

/** Same as groupByDay, bucketed by the Monday that starts each Bogotá week. */
export function groupByWeek<T>(
  items: readonly T[],
  getDate: (item: T) => DateInput,
  getValue?: (item: T) => number,
): Map<string, number> {
  return groupByPeriod(items, getDate, bogotaWeekKey, getValue);
}

/** Same as groupByDay, bucketed by Bogotá month (AAAA-MM). */
export function groupByMonth<T>(
  items: readonly T[],
  getDate: (item: T) => DateInput,
  getValue?: (item: T) => number,
): Map<string, number> {
  return groupByPeriod(items, getDate, bogotaMonthKey, getValue);
}

/** The n items with the highest score, highest first. Does not mutate `items`. */
export function topN<T>(items: readonly T[], n: number, score: (item: T) => number): T[] {
  return [...items].sort((a, b) => score(b) - score(a)).slice(0, n);
}
