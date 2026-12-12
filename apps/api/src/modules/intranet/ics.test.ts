import { describe, expect, test } from "bun:test";
import { escapeIcsText, renderIcs } from "./ics.ts";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Asamblea, ordinaria; anual",
  description: "Línea 1\nLínea 2",
  location: "Salón social",
  status: "scheduled" as const,
  startsAt: new Date("2026-12-20T15:00:00Z"),
  endsAt: new Date("2026-12-20T16:00:00Z"),
  updatedAt: new Date("2026-12-11T12:00:00Z"),
  sequence: 3,
};

describe("M69 agenda ICS", () => {
  test("text values escape separators and newlines", () => {
    expect(escapeIcsText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });
  test("renders a CRLF calendar with UTC stamps and the escaped summary", () => {
    const ics = renderIcs(base);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261220T150000Z\r\n");
    expect(ics).toContain("DTEND:20261220T160000Z\r\n");
    expect(ics).toContain("SUMMARY:Asamblea\\, ordinaria\\; anual\r\n");
    expect(ics).toContain("STATUS:CONFIRMED\r\n");
    expect(ics).toContain("SEQUENCE:3\r\n");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  test("a cancelled event is marked CANCELLED", () => {
    expect(renderIcs({ ...base, status: "cancelled" })).toContain("STATUS:CANCELLED\r\n");
  });
  test("long lines are folded at 75 octets with a leading space", () => {
    const ics = renderIcs({ ...base, description: "x".repeat(200) });
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(ics).toContain("\r\n x");
  });
});

describe("escapeIcsText folds every line break", () => {
	test("a lone carriage return is escaped like LF, so it cannot start a new property", () => {
		expect(escapeIcsText("a\rATTENDEE:x")).toBe("a\\nATTENDEE:x");
		expect(escapeIcsText("a\r\nb")).toBe("a\\nb");
	});
});
