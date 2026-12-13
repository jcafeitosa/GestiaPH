// Colombian national holidays computed per year. Pure: no clock, no I/O, no database.
// Shared-shape copy of the M5 calendar (pqrs-policy.ts) so a later merge dedups by name.
//
// [RESOLVIDO-PROVISORIO, revisao juridica pendente]: rule taken from Ley 51 de 1983 (list and moving rule)
// and Ley 35 de 1982. Not legal advice; the asesor confirms the list (M5 gate G-LEGAL-PQRS, checklist L2).
//
// Rules implemented:
// - Fixed holidays (no move): 1 Jan, 1 May, 20 Jul, 7 Aug, 8 Dec, 25 Dec.
// - Ley Emiliani (moved to the next Monday, or kept when already Monday): 6 Jan, 19 Mar, 29 Jun, 15 Aug,
//   12 Oct, 1 Nov, 11 Nov.
// - Easter-based: Jueves Santo (E-3) and Viernes Santo (E-2) are not moved; Ascension (E+39), Corpus Christi
//   (E+60) and Sagrado Corazon (E+68) are moved to the next Monday.
//
// Known consequence: when two holidays land on the same Monday (e.g. San Pedro y San Pablo and Sagrado
// Corazon on 30 Jun 2025 and 1 Jul 2030) the set holds one date, so the year has fewer than 18 distinct
// days. The calendar only answers "is this a holiday", so the effect on deadlines is the same.
// [RESOLVIDO-PROVISORIO, revisao juridica pendente]

/** Injectable holiday calendar. Tests may pass their own; production uses COLOMBIA_CALENDAR. */
export type HolidayCalendar = { isHoliday(isoDate: string): boolean };

const MS_PER_DAY = 86_400_000;

function isoToUtcMs(isoDate: string): number {
	const [y, m, d] = isoDate.split("-").map(Number) as [number, number, number];
	return Date.UTC(y, m - 1, d);
}

function utcMsToIso(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

function isoOf(year: number, month: number, day: number): string {
	return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function addDaysIso(isoDate: string, days: number): string {
	return utcMsToIso(isoToUtcMs(isoDate) + days * MS_PER_DAY);
}

/** 0 = Sunday ... 6 = Saturday. */
export function weekdayIso(isoDate: string): number {
	return new Date(isoToUtcMs(isoDate)).getUTCDay();
}

/** Anonymous Gregorian algorithm (Meeus/Jones/Butcher). Returns the Easter Sunday as "YYYY-MM-DD". */
export function easterSundayIso(year: number): string {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = ((h + l - 7 * m + 114) % 31) + 1;
	return isoOf(year, month, day);
}

/** Monday on or after the given date (the Ley Emiliani moving rule). */
function mondayOnOrAfter(isoDate: string): string {
	return addDaysIso(isoDate, (1 - weekdayIso(isoDate) + 7) % 7);
}

const COLOMBIA_FIXED_HOLIDAYS: ReadonlyArray<readonly [number, number]> = [
	[1, 1], // Ano Nuevo
	[5, 1], // Dia del Trabajo
	[7, 20], // Independencia
	[8, 7], // Batalla de Boyaca
	[12, 8], // Inmaculada Concepcion
	[12, 25], // Navidad
];

const COLOMBIA_EMILIANI_HOLIDAYS: ReadonlyArray<readonly [number, number]> = [
	[1, 6], // Reyes Magos
	[3, 19], // San Jose
	[6, 29], // San Pedro y San Pablo
	[8, 15], // Asuncion de la Virgen
	[10, 12], // Dia de la Raza
	[11, 1], // Todos los Santos
	[11, 11], // Independencia de Cartagena
];

const colombiaHolidayCache = new Map<number, ReadonlySet<string>>();

/**
 * Colombian national holidays for one year, as "YYYY-MM-DD". [RESOLVIDO-PROVISORIO, revisao juridica pendente]
 */
export function colombiaHolidays(year: number): ReadonlySet<string> {
	const cached = colombiaHolidayCache.get(year);
	if (cached) return cached;
	const holidays = new Set<string>();
	for (const [month, day] of COLOMBIA_FIXED_HOLIDAYS) {
		holidays.add(isoOf(year, month, day));
	}
	for (const [month, day] of COLOMBIA_EMILIANI_HOLIDAYS) {
		holidays.add(mondayOnOrAfter(isoOf(year, month, day)));
	}
	const easter = easterSundayIso(year);
	holidays.add(addDaysIso(easter, -3)); // Jueves Santo (not moved)
	holidays.add(addDaysIso(easter, -2)); // Viernes Santo (not moved)
	holidays.add(mondayOnOrAfter(addDaysIso(easter, 39))); // Ascension (moved)
	holidays.add(mondayOnOrAfter(addDaysIso(easter, 60))); // Corpus Christi (moved)
	holidays.add(mondayOnOrAfter(addDaysIso(easter, 68))); // Sagrado Corazon (moved)
	colombiaHolidayCache.set(year, holidays);
	return holidays;
}

/** Colombia calendar for any date. Years are computed on first use and cached. */
export const COLOMBIA_CALENDAR: HolidayCalendar = {
	isHoliday: (isoDate) =>
		colombiaHolidays(Number(isoDate.slice(0, 4))).has(isoDate),
};
