// M25 calendar: business days and contact windows, with holidays injected. Dates are derived from the clock,
// so no test depends on a literal "now".
import { describe, expect, test } from "bun:test";
import {
	addBusinessDays,
	createCalendar,
	dayKeyOf,
	instantAt,
	isContactAllowed,
	nextContactInstant,
	shiftDay,
	weekdayOf,
} from "./convivencia-calendar.ts";
import { CO_CONVIVENCIA_PACK } from "./convivencia-jurisdiction.ts";

const OFFSET = -5 * 60;
const NO_HOLIDAYS = createCalendar([]);
const WINDOWS = CO_CONVIVENCIA_PACK.contactWindows;

/** Next local day (Bogota) whose weekday is `wd`, strictly after today. */
function nextWeekday(wd: number): string {
	let day = dayKeyOf(new Date(), OFFSET);
	do day = shiftDay(day, 1);
	while (weekdayOf(day) !== wd);
	return day;
}
const at = (day: string, hour: number, minute = 0) =>
	instantAt(day, hour * 60 + minute, OFFSET);
const endOf = (day: string) =>
	new Date(instantAt(day, 1440, OFFSET).getTime() - 1);

describe("business days", () => {
	test("Saturday and Sunday are skipped", () => {
		const friday = nextWeekday(5);
		const monday = shiftDay(friday, 3);
		expect(addBusinessDays(at(friday, 10), 1, NO_HOLIDAYS, OFFSET)).toEqual(
			endOf(monday),
		);
	});

	test("a holiday on the next weekday is skipped", () => {
		const monday = nextWeekday(1);
		const cal = createCalendar([monday]);
		expect(
			addBusinessDays(at(shiftDay(monday, -1), 10), 1, cal, OFFSET),
		).toEqual(endOf(shiftDay(monday, 1)));
	});

	test("the deadline is the last instant of the n-th business day, not its start", () => {
		const monday = nextWeekday(1);
		const deadline = addBusinessDays(at(monday, 9), 2, NO_HOLIDAYS, OFFSET);
		expect(deadline).toEqual(endOf(shiftDay(monday, 2)));
		expect(deadline.getTime()).toBeGreaterThan(
			at(shiftDay(monday, 2), 9).getTime(),
		);
	});

	test("n below 1 is a programming error", () => {
		expect(() => addBusinessDays(new Date(), 0, NO_HOLIDAYS, OFFSET)).toThrow(
			RangeError,
		);
	});

	test("malformed day keys are rejected", () => {
		expect(() => weekdayOf("2026/12/10")).toThrow(RangeError);
	});
});

describe("contact windows (RN-6)", () => {
	test("a Sunday instant moves to Monday opening", () => {
		const sunday = nextWeekday(0);
		const monday = shiftDay(sunday, 1);
		expect(
			nextContactInstant(at(sunday, 10), WINDOWS, NO_HOLIDAYS, OFFSET, true),
		).toEqual(at(monday, 7));
	});

	test("Saturday evening moves to Monday opening", () => {
		const saturday = nextWeekday(6);
		expect(
			nextContactInstant(at(saturday, 16), WINDOWS, NO_HOLIDAYS, OFFSET, true),
		).toEqual(at(shiftDay(saturday, 2), 7));
	});

	test("an instant inside the window is returned unchanged", () => {
		const monday = nextWeekday(1);
		const inside = at(monday, 10);
		expect(
			nextContactInstant(inside, WINDOWS, NO_HOLIDAYS, OFFSET, true),
		).toEqual(inside);
		expect(isContactAllowed(inside, WINDOWS, NO_HOLIDAYS, OFFSET, true)).toBe(
			true,
		);
	});

	test("the weekday window closes at 19:00 exactly", () => {
		const monday = nextWeekday(1);
		expect(
			isContactAllowed(at(monday, 19), WINDOWS, NO_HOLIDAYS, OFFSET, true),
		).toBe(false);
		expect(
			isContactAllowed(at(monday, 18, 59), WINDOWS, NO_HOLIDAYS, OFFSET, true),
		).toBe(true);
	});

	test("a holiday is not a contact day when the pack excludes holidays", () => {
		const monday = nextWeekday(1);
		const cal = createCalendar([monday]);
		expect(isContactAllowed(at(monday, 10), WINDOWS, cal, OFFSET, true)).toBe(
			false,
		);
		expect(isContactAllowed(at(monday, 10), WINDOWS, cal, OFFSET, false)).toBe(
			true,
		);
	});
});
