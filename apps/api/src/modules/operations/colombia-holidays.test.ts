// Colombian holiday calendar (Ley 51 de 1983). Expected dates are written by hand, not derived from the code.
// [RESOLVIDO-PROVISORIO, revisao juridica pendente]
import { describe, expect, test } from "bun:test";
import {
	addDaysIso,
	COLOMBIA_CALENDAR,
	colombiaHolidays,
	easterSundayIso,
	weekdayIso,
} from "./colombia-holidays.ts";
import {
	addBusinessDays,
	createCalendar,
	isBusinessDay,
} from "./convivencia-calendar.ts";

const sorted = (set: ReadonlySet<string>) => [...set].sort();

describe("Easter Sunday (Gregorian)", () => {
	test.each([
		[2025, "2025-04-20"],
		[2026, "2026-04-05"],
		[2027, "2027-03-28"],
		[2028, "2028-04-16"],
		[2029, "2029-04-01"],
		[2030, "2030-04-21"],
	])("%i", (year, easter) => {
		expect(easterSundayIso(year)).toBe(easter);
	});
});

describe("full year lists", () => {
	test("2026: 18 distinct holidays", () => {
		expect(sorted(colombiaHolidays(2026))).toEqual([
			"2026-01-01",
			"2026-01-12",
			"2026-03-23",
			"2026-04-02",
			"2026-04-03",
			"2026-05-01",
			"2026-05-18",
			"2026-06-08",
			"2026-06-15",
			"2026-06-29",
			"2026-07-20",
			"2026-08-07",
			"2026-08-17",
			"2026-10-12",
			"2026-11-02",
			"2026-11-16",
			"2026-12-08",
			"2026-12-25",
		]);
	});

	test("2027: 18 distinct holidays", () => {
		expect(sorted(colombiaHolidays(2027))).toEqual([
			"2027-01-01",
			"2027-01-11",
			"2027-03-22",
			"2027-03-25",
			"2027-03-26",
			"2027-05-01",
			"2027-05-10",
			"2027-05-31",
			"2027-06-07",
			"2027-07-05",
			"2027-07-20",
			"2027-08-07",
			"2027-08-16",
			"2027-10-18",
			"2027-11-01",
			"2027-11-15",
			"2027-12-08",
			"2027-12-25",
		]);
	});

	test("2025: San Pedro (Sunday 29 Jun) and Sagrado Corazon collide on Monday 30 Jun, so 17 distinct days", () => {
		const days = sorted(colombiaHolidays(2025));
		expect(days).toHaveLength(17);
		expect(days).toEqual([
			"2025-01-01",
			"2025-01-06",
			"2025-03-24",
			"2025-04-17",
			"2025-04-18",
			"2025-05-01",
			"2025-06-02",
			"2025-06-23",
			"2025-06-30",
			"2025-07-20",
			"2025-08-07",
			"2025-08-18",
			"2025-10-13",
			"2025-11-03",
			"2025-11-17",
			"2025-12-08",
			"2025-12-25",
		]);
	});
});

describe("spot checks 2028-2030 (moved dates and Easter-based dates)", () => {
	test("2028 Easter 16 Apr: Holy Thu/Fri, Ascension 29 May, Corpus 19 Jun, Sagrado 26 Jun", () => {
		const h = colombiaHolidays(2028);
		for (const d of [
			"2028-04-13",
			"2028-04-14",
			"2028-05-29",
			"2028-06-19",
			"2028-06-26",
			"2028-01-10", // Reyes moved from Thu 6 Jan
			"2028-03-20", // San Jose moved from Sun 19 Mar
			"2028-07-03", // San Pedro moved from Thu 29 Jun
			"2028-08-21", // Asuncion moved from Tue 15 Aug
		]) {
			expect(h.has(d)).toBe(true);
		}
	});

	test("2029 Easter 1 Apr: Ascension 14 May, Corpus 4 Jun, Sagrado 11 Jun, San Pedro 2 Jul", () => {
		const h = colombiaHolidays(2029);
		for (const d of [
			"2029-03-29",
			"2029-03-30",
			"2029-05-14",
			"2029-06-04",
			"2029-06-11",
			"2029-07-02",
		]) {
			expect(h.has(d)).toBe(true);
		}
	});

	test("2030 Easter 21 Apr: Ascension 3 Jun, Corpus 24 Jun, Sagrado and San Pedro both 1 Jul", () => {
		const h = colombiaHolidays(2030);
		for (const d of ["2030-04-18", "2030-04-19", "2030-06-03", "2030-06-24", "2030-07-01"]) {
			expect(h.has(d)).toBe(true);
		}
		expect(h.has("2030-06-28")).toBe(false);
	});
});

describe("rule properties across 2025-2030", () => {
	const years = [2025, 2026, 2027, 2028, 2029, 2030];

	test("every date is a valid ISO day that belongs to its own year", () => {
		for (const y of years) {
			for (const d of colombiaHolidays(y)) {
				expect(d.startsWith(`${y}-`)).toBe(true);
				expect(addDaysIso(d, 0)).toBe(d);
			}
		}
	});

	test("Ley Emiliani and moved Easter holidays fall on a Monday (kept or moved to the next Monday)", () => {
		const emiliani: ReadonlyArray<readonly [number, number]> = [
			[1, 6],
			[3, 19],
			[6, 29],
			[8, 15],
			[10, 12],
			[11, 1],
			[11, 11],
		];
		for (const y of years) {
			const easter = easterSundayIso(y);
			const pad = (n: number) => String(n).padStart(2, "0");
			const originals = [
				...emiliani.map(([m, d]) => `${y}-${pad(m)}-${pad(d)}`),
				addDaysIso(easter, 39),
				addDaysIso(easter, 60),
				addDaysIso(easter, 68),
			];
			for (const original of originals) {
				// Walk forward to the first Monday on or after the original date.
				let monday = original;
				while (weekdayIso(monday) !== 1) monday = addDaysIso(monday, 1);
				expect(weekdayIso(monday)).toBe(1);
				expect(colombiaHolidays(y).has(monday)).toBe(true);
			}
		}
	});

	test("Jueves and Viernes Santo are never moved", () => {
		for (const y of years) {
			const easter = easterSundayIso(y);
			expect(colombiaHolidays(y).has(addDaysIso(easter, -3))).toBe(true);
			expect(colombiaHolidays(y).has(addDaysIso(easter, -2))).toBe(true);
		}
	});

	test("the result is cached and stable", () => {
		expect(colombiaHolidays(2026)).toBe(colombiaHolidays(2026));
	});
});

describe("COLOMBIA_CALENDAR and business days", () => {
	test("isHoliday answers by date across years", () => {
		expect(COLOMBIA_CALENDAR.isHoliday("2026-05-18")).toBe(true);
		expect(COLOMBIA_CALENDAR.isHoliday("2026-05-19")).toBe(false);
		expect(COLOMBIA_CALENDAR.isHoliday("2027-11-15")).toBe(true);
	});

	test("a Monday holiday is not a business day", () => {
		expect(isBusinessDay(COLOMBIA_CALENDAR, "2026-05-18")).toBe(false);
		expect(isBusinessDay(COLOMBIA_CALENDAR, "2026-05-19")).toBe(true);
	});

	test("deadline skips the Monday Ascension holiday (Thu 14 May 2026, 2 business days)", () => {
		// Bogota is UTC-5. Fri 15 May is business day 1, Mon 18 May is a holiday, Tue 19 May is day 2.
		const from = new Date("2026-05-14T17:00:00-05:00");
		const withHolidays = addBusinessDays(from, 2, COLOMBIA_CALENDAR, -300);
		expect(withHolidays.toISOString()).toBe("2026-05-20T04:59:59.999Z");
		const noHolidays = addBusinessDays(from, 2, createCalendar([]), -300);
		expect(noHolidays.toISOString()).toBe("2026-05-19T04:59:59.999Z");
	});
});
