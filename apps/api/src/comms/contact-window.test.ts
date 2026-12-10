import { describe, expect, test } from "bun:test";
import {
  colombianHolidays,
  easterSunday,
  evaluateOutboundContact,
  isInContactWindow,
  nextContactWindowOpen,
} from "./contact-window.ts";

/** Builds an instant from a Bogota wall-clock time (UTC-5, no DST). */
function bogota(iso: string): Date {
  return new Date(`${iso}-05:00`);
}

describe("easterSunday", () => {
  test("matches known Easter dates", () => {
    expect(easterSunday(2025).toISOString().slice(0, 10)).toBe("2025-04-20");
    expect(easterSunday(2026).toISOString().slice(0, 10)).toBe("2026-04-05");
    expect(easterSunday(2027).toISOString().slice(0, 10)).toBe("2027-03-28");
  });
});

describe("colombianHolidays", () => {
  test("2026 holidays are moved to Mondays where the law requires it", () => {
    const h = colombianHolidays(2026);
    for (const day of [
      "2026-01-01", // Año Nuevo
      "2026-01-12", // Reyes (moved from Jan 6)
      "2026-03-23", // San José (moved from Mar 19)
      "2026-04-02", // Jueves Santo
      "2026-04-03", // Viernes Santo
      "2026-05-01",
      "2026-05-18", // Ascensión (moved)
      "2026-06-08", // Corpus Christi (moved)
      "2026-06-15", // Sagrado Corazón (moved)
      "2026-06-29", // San Pedro y San Pablo
      "2026-07-20",
      "2026-08-07",
      "2026-08-17", // Asunción (moved from Aug 15)
      "2026-10-12",
      "2026-11-02", // Todos los Santos (moved from Nov 1)
      "2026-11-16", // Independencia de Cartagena (moved from Nov 11)
      "2026-12-08",
      "2026-12-25",
    ]) {
      expect(h.has(day)).toBe(true);
    }
    expect(h.has("2026-01-06")).toBe(false);
  });
});

describe("isInContactWindow", () => {
  test("weekday 07:00 opens and 19:00 closes (end exclusive)", () => {
    // 2026-12-14 is a Monday, not a holiday.
    expect(isInContactWindow(bogota("2026-12-14T06:59:00"))).toBe(false);
    expect(isInContactWindow(bogota("2026-12-14T07:00:00"))).toBe(true);
    expect(isInContactWindow(bogota("2026-12-14T18:59:00"))).toBe(true);
    expect(isInContactWindow(bogota("2026-12-14T19:00:00"))).toBe(false);
  });

  test("Saturday opens 08:00 and closes 15:00", () => {
    // 2026-12-12 is a Saturday.
    expect(isInContactWindow(bogota("2026-12-12T07:59:00"))).toBe(false);
    expect(isInContactWindow(bogota("2026-12-12T08:00:00"))).toBe(true);
    expect(isInContactWindow(bogota("2026-12-12T14:59:00"))).toBe(true);
    expect(isInContactWindow(bogota("2026-12-12T15:00:00"))).toBe(false);
  });

  test("Sundays are closed all day", () => {
    // 2026-12-13 is a Sunday.
    expect(isInContactWindow(bogota("2026-12-13T10:00:00"))).toBe(false);
  });

  test("holidays are closed even on a weekday", () => {
    // 2026-12-08 (Inmaculada) is a Tuesday holiday.
    expect(isInContactWindow(bogota("2026-12-08T10:00:00"))).toBe(false);
    // 2026-12-09 is an ordinary Wednesday.
    expect(isInContactWindow(bogota("2026-12-09T10:00:00"))).toBe(true);
  });

  test("uses America/Bogota, not UTC: 12:00Z is 07:00 local", () => {
    expect(isInContactWindow(new Date("2026-12-14T12:00:00Z"))).toBe(true);
    expect(isInContactWindow(new Date("2026-12-14T11:59:00Z"))).toBe(false);
  });
});

describe("nextContactWindowOpen", () => {
  test("Friday evening opens again Saturday 08:00, not Monday", () => {
    const next = nextContactWindowOpen(bogota("2026-12-11T20:00:00"));
    expect(next.toISOString()).toBe(bogota("2026-12-12T08:00:00").toISOString());
  });

  test("Saturday 16:00 skips Sunday to Monday", () => {
    const next = nextContactWindowOpen(bogota("2026-12-12T16:00:00"));
    expect(next.toISOString()).toBe(bogota("2026-12-14T07:00:00").toISOString());
  });

  test("before opening on a weekday returns that day's opening", () => {
    const next = nextContactWindowOpen(bogota("2026-12-14T05:00:00"));
    expect(next.toISOString()).toBe(bogota("2026-12-14T07:00:00").toISOString());
  });

  test("skips the holiday of 2026-12-08 on a Monday-to-Tuesday boundary", () => {
    const next = nextContactWindowOpen(bogota("2026-12-07T20:00:00"));
    expect(next.toISOString()).toBe(bogota("2026-12-09T07:00:00").toISOString());
  });
});

describe("evaluateOutboundContact", () => {
  test("operational contact inside the window is allowed", () => {
    expect(evaluateOutboundContact({ at: bogota("2026-12-14T10:00:00"), purpose: "operational" })).toEqual({
      allowed: true,
      reason: "in_window",
    });
  });

  test("operational contact on Sunday is blocked with the next opening", () => {
    const decision = evaluateOutboundContact({ at: bogota("2026-12-13T10:00:00"), purpose: "operational" });
    expect(decision).toEqual({
      allowed: false,
      reason: "outside_window",
      nextAllowedAt: bogota("2026-12-14T07:00:00"),
    });
  });

  test("collection contact is allowed once per Bogota day", () => {
    expect(
      evaluateOutboundContact({ at: bogota("2026-12-14T10:00:00"), purpose: "collection", collectionContactsToday: 0 }),
    ).toEqual({ allowed: true, reason: "in_window" });
  });

  test("second collection contact the same day is blocked until the next day's window", () => {
    const decision = evaluateOutboundContact({
      at: bogota("2026-12-14T10:00:00"),
      purpose: "collection",
      collectionContactsToday: 1,
    });
    expect(decision).toEqual({
      allowed: false,
      reason: "daily_collection_limit",
      nextAllowedAt: bogota("2026-12-15T07:00:00"),
    });
  });

  test("collection outside the window is blocked even with no contact today", () => {
    const decision = evaluateOutboundContact({
      at: bogota("2026-12-14T20:00:00"),
      purpose: "collection",
      collectionContactsToday: 0,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.allowed === false && decision.reason).toBe("outside_window");
  });

  test("physical-safety crisis bypasses the window and the daily cap, with an audit record", () => {
    const at = bogota("2026-12-13T23:00:00");
    expect(
      evaluateOutboundContact({
        at,
        purpose: "emergency",
        collectionContactsToday: 5,
        crisis: { category: "physical_safety", onDutyAdminId: "admin-1", reason: "incendio torre 3" },
      }),
    ).toEqual({
      allowed: true,
      reason: "crisis_bypass",
      audit: { category: "physical_safety", onDutyAdminId: "admin-1", reason: "incendio torre 3", approvedAt: at },
    });
  });

  test("emergency without physical-safety category gets no bypass", () => {
    const decision = evaluateOutboundContact({
      at: bogota("2026-12-13T23:00:00"),
      purpose: "emergency",
    });
    expect(decision.allowed).toBe(false);
  });

  test("crisis bypass without an on-duty admin or reason is refused", () => {
    expect(() =>
      evaluateOutboundContact({
        at: bogota("2026-12-13T23:00:00"),
        purpose: "emergency",
        crisis: { category: "physical_safety", onDutyAdminId: "", reason: "x" },
      }),
    ).toThrow();
  });
});
