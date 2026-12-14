import { describe, expect, test } from "bun:test";
import { mergedTimesValid, parseEventInput, parseEventPatch, parseRsvpBody } from "./events-validate.ts";

const now = new Date("2026-12-11T12:00:00Z");
const valid = {
  title: "Asamblea de mantenimiento",
  starts_at: "2026-12-20T15:00:00Z",
  ends_at: "2026-12-20T16:00:00Z",
};

describe("M69 agenda validation", () => {
  test("a future event with a title and valid times is accepted", () => {
    const e = parseEventInput(valid, now);
    expect(e?.title).toBe("Asamblea de mantenimiento");
    expect(e?.audience).toBe("all");
    expect(e?.description).toBe("");
    expect(e?.location).toBeNull();
  });
  test("events in the past, with ends before starts, or longer than two weeks are refused", () => {
    expect(parseEventInput({ ...valid, starts_at: "2026-12-10T10:00:00Z", ends_at: "2026-12-10T11:00:00Z" }, now)).toBeNull();
    expect(parseEventInput({ ...valid, ends_at: "2026-12-20T14:00:00Z" }, now)).toBeNull();
    expect(parseEventInput({ ...valid, ends_at: "2027-02-01T00:00:00Z" }, now)).toBeNull();
  });
  test("impossible components (month 00/13, day 00, Apr 31, minute/second 60, Feb 29 non-leap) are refused", () => {
    for (const starts_at of [
      "2027-00-15T10:00:00Z",
      "2027-13-15T10:00:00Z",
      "2027-01-00T10:00:00Z",
      "2027-04-31T10:00:00Z",
      "2027-01-15T10:60:00Z",
      "2027-01-15T10:00:60Z",
      "2027-02-29T10:00:00Z",
    ]) {
      expect(parseEventInput({ ...valid, starts_at }, now)).toBeNull();
      // A patch's starts_at goes through the same instant() gate.
      expect(parseEventPatch({ starts_at })).toBeNull();
    }
  });
  test("Feb 29 in a leap year and 23:59:59 are accepted", () => {
    const e = parseEventInput(
      { ...valid, starts_at: "2028-02-29T23:59:59Z", ends_at: "2028-03-01T00:30:00Z" },
      now,
    );
    expect(e?.startsAt.toISOString()).toBe("2028-02-29T23:59:59.000Z");
  });
  test("an impossible calendar date or time is refused, not normalized to another day", () => {
    expect(parseEventInput({ ...valid, starts_at: "2027-02-31T10:00:00Z", ends_at: "2027-02-31T11:00:00Z" }, now)).toBeNull();
    expect(parseEventInput({ ...valid, starts_at: "2026-12-20T24:00:00Z" }, now)).toBeNull();
    expect(parseEventPatch({ starts_at: "2027-02-31T10:00:00-05:00" })).toBeNull();
  });
  test("an unknown audience, a blank title or a non-ISO time is refused", () => {
    expect(parseEventInput({ ...valid, audience: "everyone" }, now)).toBeNull();
    expect(parseEventInput({ ...valid, title: "   " }, now)).toBeNull();
    expect(parseEventInput({ ...valid, starts_at: "20 de diciembre" }, now)).toBeNull();
  });
  test("a patch must change something, and status can only be cancelled", () => {
    expect(parseEventPatch({})).toBeNull();
    expect(parseEventPatch({ status: "scheduled" })).toBeNull();
    expect(parseEventPatch({ status: "cancelled" })).toEqual({ status: "cancelled" });
    expect(parseEventPatch({ location: null })).toEqual({ location: null });
  });
  test("merged times must still be ordered and within the span limit", () => {
    expect(mergedTimesValid(new Date("2026-12-20T15:00:00Z"), new Date("2026-12-20T14:00:00Z"))).toBe(false);
    expect(mergedTimesValid(new Date("2026-12-20T15:00:00Z"), new Date("2026-12-20T16:00:00Z"))).toBe(true);
  });
  test("RSVP accepts going and not_going only", () => {
    expect(parseRsvpBody({ response: "going" })).toBe("going");
    expect(parseRsvpBody({ response: "yes" })).toBeNull();
  });
});

describe("create rejects an invalid location instead of dropping it", () => {
	const now = new Date("2030-01-01T00:00:00Z");
	const base = { title: "Asamblea", starts_at: "2030-01-02T10:00:00Z", ends_at: "2030-01-02T11:00:00Z" };
	test("empty, blank, numeric and over-long locations are rejected", () => {
		for (const location of ["", "   ", 5, "x".repeat(201)]) {
			expect(parseEventInput({ ...base, location }, now)).toBeNull();
		}
	});
	test("an absent or null location is accepted as no location", () => {
		expect(parseEventInput({ ...base }, now)?.location).toBeNull();
		expect(parseEventInput({ ...base, location: null }, now)?.location).toBeNull();
	});
});
