// M7 rules as pure functions. Each test fails with a plausible defect if the rule is removed or inverted.
import { describe, expect, test } from "bun:test";
import {
  MAX_MOTIVO_LENGTH,
  RESERVATION_MOTIVO_RETENTION_DAYS,
  RESERVATION_MOTIVO_RETENTION_MAX_DAYS,
  RESERVATION_MOTIVO_RETENTION_MIN_DAYS,
  RESERVATION_POLICY,
  checkActiveLimit,
  checkAnticipation,
  checkBlackout,
  checkDuration,
  checkRange,
  checkTransition,
  initialStatus,
  isBlocking,
  isMotivoPastRetention,
  isReminderDue,
  motivoRetentionExpiresAt,
  validateMotivo,
} from "./reservation-policy.ts";

const H = 60 * 60 * 1000;
const D = 24 * H;
const now = new Date("2026-12-10T12:00:00Z");
const at = (ms: number) => new Date(now.getTime() + ms);

describe("RN-3: range", () => {
  test("end equal to start is invalid", () => {
    expect(checkRange({ startsAt: now, endsAt: now })).toEqual({ ok: false, code: "invalid_range" });
  });
  test("invalid date is invalid", () => {
    expect(checkRange({ startsAt: new Date("x"), endsAt: now })).toEqual({ ok: false, code: "invalid_range" });
  });
  test("end after start is valid", () => {
    expect(checkRange({ startsAt: now, endsAt: at(H) })).toEqual({ ok: true });
  });
});

describe("RN-9: anticipation window", () => {
  test("23 h ahead is too soon", () => {
    expect(checkAnticipation({ startsAt: at(23 * H), endsAt: at(24 * H) }, now)).toEqual({ ok: false, code: "too_soon" });
  });
  test("exactly 24 h ahead is accepted", () => {
    expect(checkAnticipation({ startsAt: at(D), endsAt: at(D + H) }, now)).toEqual({ ok: true });
  });
  test("91 days ahead is too far", () => {
    expect(checkAnticipation({ startsAt: at(91 * D), endsAt: at(91 * D + H) }, now)).toEqual({ ok: false, code: "too_far" });
  });
});

describe("D-4: duration cap", () => {
  test("4 h 01 min is too long by default", () => {
    expect(checkDuration({ startsAt: now, endsAt: at(4 * H + 60_000) })).toEqual({ ok: false, code: "too_long" });
  });
  test("exactly 4 h is accepted", () => {
    expect(checkDuration({ startsAt: now, endsAt: at(4 * H) })).toEqual({ ok: true });
  });
  test("a zone may set its own cap", () => {
    expect(checkDuration({ startsAt: now, endsAt: at(6 * H) }, 8 * H)).toEqual({ ok: true });
  });
});

describe("D-2: active reservations per unit", () => {
  test("default limit is 2", () => {
    expect(RESERVATION_POLICY.activeLimitPerUnit).toBe(2);
  });
  test("a unit with 2 active reservations cannot add a third", () => {
    expect(checkActiveLimit(2)).toEqual({ ok: false, code: "active_limit" });
  });
  test("a unit with 1 active reservation can add one more", () => {
    expect(checkActiveLimit(1)).toEqual({ ok: true });
  });
});

describe("RN-7: blackout", () => {
  const blackout = { startsAt: at(2 * H), endsAt: at(3 * H) };
  test("overlapping reservation is blocked", () => {
    expect(checkBlackout({ startsAt: at(H), endsAt: at(2.5 * H) }, [blackout])).toEqual({ ok: false, code: "blackout" });
  });
  test("reservation that ends exactly where the blackout starts is allowed", () => {
    expect(checkBlackout({ startsAt: at(H), endsAt: at(2 * H) }, [blackout])).toEqual({ ok: true });
  });
});

describe("RN-4 / D-3: initial status", () => {
  test("auto zones confirm at once", () => {
    expect(initialStatus("auto")).toBe("confirmed");
  });
  test("manual zones wait for the admin", () => {
    expect(initialStatus("manual")).toBe("pending");
  });
});

describe("RN-4b / RN-5: transitions", () => {
  test("only the admin confirms", () => {
    expect(checkTransition("pending", "confirmed", "holder")).toEqual({ ok: false, code: "forbidden" });
    expect(checkTransition("pending", "confirmed", "admin")).toEqual({ ok: true });
  });
  test("only the admin rejects", () => {
    expect(checkTransition("pending", "rejected", "other")).toEqual({ ok: false, code: "forbidden" });
    expect(checkTransition("pending", "rejected", "admin")).toEqual({ ok: true });
  });
  test("the holder may cancel their own reservation", () => {
    expect(checkTransition("confirmed", "cancelled", "holder")).toEqual({ ok: true });
  });
  test("a third party may not cancel", () => {
    expect(checkTransition("confirmed", "cancelled", "other")).toEqual({ ok: false, code: "forbidden" });
  });
  test("rejected and cancelled are terminal", () => {
    expect(checkTransition("cancelled", "confirmed", "admin")).toEqual({ ok: false, code: "invalid_transition" });
    expect(checkTransition("rejected", "confirmed", "admin")).toEqual({ ok: false, code: "invalid_transition" });
  });
});

describe("RN-2: blocking statuses", () => {
  test("pending and confirmed block the slot, rejected and cancelled do not", () => {
    expect(isBlocking("pending")).toBe(true);
    expect(isBlocking("confirmed")).toBe(true);
    expect(isBlocking("rejected")).toBe(false);
    expect(isBlocking("cancelled")).toBe(false);
  });
});

describe("RN-6: motivo for on-behalf bookings", () => {
  test("a missing, blank or non-string motivo is required", () => {
    expect(validateMotivo(undefined)).toEqual({ ok: false, code: "motivo_required" });
    expect(validateMotivo("   ")).toEqual({ ok: false, code: "motivo_required" });
    expect(validateMotivo(42)).toEqual({ ok: false, code: "motivo_required" });
  });

  test("a motivo over the cap is refused, one at the cap passes trimmed", () => {
    expect(validateMotivo("x".repeat(MAX_MOTIVO_LENGTH + 1))).toEqual({ ok: false, code: "motivo_too_long" });
    expect(validateMotivo("  " + "x".repeat(MAX_MOTIVO_LENGTH) + "  ")).toEqual({
      ok: true,
      motivo: "x".repeat(MAX_MOTIVO_LENGTH),
    });
  });
});

describe("motivo retention (#868, Q-5): 12 months from the reservation end", () => {
  const endsAt = new Date("2026-01-10T12:00:00Z");

  test("the default expiry is 365 days after endsAt and the bounds bracket it", () => {
    expect(motivoRetentionExpiresAt(endsAt).getTime()).toBe(endsAt.getTime() + 365 * D);
    expect(RESERVATION_MOTIVO_RETENTION_DAYS).toBe(365);
    expect(RESERVATION_MOTIVO_RETENTION_MIN_DAYS).toBeLessThan(RESERVATION_MOTIVO_RETENTION_DAYS);
    expect(RESERVATION_MOTIVO_RETENTION_DAYS).toBeLessThanOrEqual(RESERVATION_MOTIVO_RETENTION_MAX_DAYS);
  });

  test("past retention from the expiry instant on, never before", () => {
    expect(isMotivoPastRetention(endsAt, motivoRetentionExpiresAt(endsAt))).toBe(true);
    expect(isMotivoPastRetention(endsAt, new Date(motivoRetentionExpiresAt(endsAt).getTime() - 1))).toBe(false);
    expect(isMotivoPastRetention(endsAt, endsAt)).toBe(false);
  });

  test("a reservation that has not ended is never past retention", () => {
    expect(isMotivoPastRetention(at(D), now)).toBe(false);
    expect(isMotivoPastRetention(at(400 * D), now)).toBe(false);
  });

  test("a caller retention overrides the default", () => {
    expect(isMotivoPastRetention(endsAt, new Date(endsAt.getTime() + 30 * D), 30)).toBe(true);
    expect(isMotivoPastRetention(endsAt, new Date(endsAt.getTime() + 364 * D), 365)).toBe(false);
  });
});

describe("RN-8: reminder due window", () => {
  test("confirmed starting within 24 h is due; at exactly 24 h is due; later is not", () => {
    expect(isReminderDue({ status: "confirmed", startsAt: at(H) }, now)).toBe(true);
    expect(isReminderDue({ status: "confirmed", startsAt: at(D) }, now)).toBe(true);
    expect(isReminderDue({ status: "confirmed", startsAt: at(D + H) }, now)).toBe(false);
  });

  test("pending, cancelled and already-started reservations are never due", () => {
    expect(isReminderDue({ status: "pending", startsAt: at(H) }, now)).toBe(false);
    expect(isReminderDue({ status: "cancelled", startsAt: at(H) }, now)).toBe(false);
    expect(isReminderDue({ status: "confirmed", startsAt: at(-H) }, now)).toBe(false);
  });
});
