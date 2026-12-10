// M25 business-day arithmetic and contact windows. Pure: no clock, no I/O.
// Days are "YYYY-MM-DD" in the coproperty's local calendar. The country pack supplies the UTC offset and the
// contact windows; holidays are injected, so no holiday list lives in code.

export type DayKey = string;

/** Injectable holiday source (feriados). The jurisdiction's calculation rule is `[PENDENTE-ASESOR]`. */
export interface BusinessCalendar {
	isHoliday(day: DayKey): boolean;
}

/** One open window per weekday (0 = Sunday). Minutes are local minutes after midnight. */
export type ContactWindow = {
	weekday: number;
	fromMinute: number;
	toMinute: number;
};

export function createCalendar(holidays: Iterable<DayKey>): BusinessCalendar {
	const set = new Set(holidays);
	return { isHoliday: (day) => set.has(day) };
}

const MINUTE_MS = 60_000;
const DAY_MS = 1440 * MINUTE_MS;

function utcOfDay(day: DayKey): number {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
	if (!m) throw new RangeError(`invalid day key: ${day}`);
	return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function weekdayOf(day: DayKey): number {
	return new Date(utcOfDay(day)).getUTCDay();
}

export function shiftDay(day: DayKey, n: number): DayKey {
	return new Date(utcOfDay(day) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Local day of an instant for a fixed UTC offset (Colombia has no DST). */
export function dayKeyOf(instant: Date, offsetMinutes: number): DayKey {
	return new Date(instant.getTime() + offsetMinutes * MINUTE_MS)
		.toISOString()
		.slice(0, 10);
}

/** Instant at `minute` (0..1440) local to `day`. Minute 1440 is the start of the next local day. */
export function instantAt(
	day: DayKey,
	minute: number,
	offsetMinutes: number,
): Date {
	return new Date(
		utcOfDay(day) + minute * MINUTE_MS - offsetMinutes * MINUTE_MS,
	);
}

export function isBusinessDay(cal: BusinessCalendar, day: DayKey): boolean {
	const wd = weekdayOf(day);
	return wd >= 1 && wd <= 5 && !cal.isHoliday(day);
}

/**
 * Deadline in business days counted from the day after `from` (local). The deadline is the last instant
 * (23:59:59.999 local) of the n-th business day. Saturdays, Sundays and holidays do not count.
 */
export function addBusinessDays(
	from: Date,
	n: number,
	cal: BusinessCalendar,
	offsetMinutes: number,
): Date {
	if (!Number.isInteger(n) || n < 1)
		throw new RangeError("business days must be an integer >= 1");
	let day = dayKeyOf(from, offsetMinutes);
	let counted = 0;
	while (counted < n) {
		day = shiftDay(day, 1);
		if (isBusinessDay(cal, day)) counted++;
	}
	return new Date(instantAt(day, 1440, offsetMinutes).getTime() - 1);
}

/**
 * RN-6 contact windows. Returns `at` when it already falls inside a window, the next window opening when it
 * does not, or null when no window opens within the next two weeks.
 */
export function nextContactInstant(
	at: Date,
	windows: readonly ContactWindow[],
	cal: BusinessCalendar,
	offsetMinutes: number,
	excludeHolidays: boolean,
): Date | null {
	const first = dayKeyOf(at, offsetMinutes);
	for (let k = 0; k <= 14; k++) {
		const day = shiftDay(first, k);
		if (excludeHolidays && cal.isHoliday(day)) continue;
		const wd = weekdayOf(day);
		const w = windows.find((x) => x.weekday === wd);
		if (!w) continue;
		const open = instantAt(day, w.fromMinute, offsetMinutes);
		const close = instantAt(day, w.toMinute, offsetMinutes);
		if (at.getTime() < close.getTime())
			return at.getTime() >= open.getTime() ? at : open;
	}
	return null;
}

export function isContactAllowed(
	at: Date,
	windows: readonly ContactWindow[],
	cal: BusinessCalendar,
	offsetMinutes: number,
	excludeHolidays: boolean,
): boolean {
	const next = nextContactInstant(
		at,
		windows,
		cal,
		offsetMinutes,
		excludeHolidays,
	);
	return next !== null && next.getTime() === at.getTime();
}
