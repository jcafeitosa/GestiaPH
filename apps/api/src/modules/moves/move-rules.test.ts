// M18 pure rules: state machine, America/Bogota calendar, input and policy validation, decision order, plate and token.
import { describe, expect, test } from "bun:test";
import {
  bogotaDay,
  bogotaDayBounds,
  bogotaMinuteOfDay,
  canTransitionMove,
  decideMoveWindow,
  hashGateToken,
  hashPlate,
  minuteToClock,
  MOVE_STATUSES,
  type MoveRules,
  type MoveStatus,
  newGateToken,
  normalizePlate,
  unitRequestable,
  validateDecisionReason,
  validateMoveRequestInput,
  validateMovePolicyInput,
} from "./move-rules.ts";

const UNIT = "0b1e5d2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b";
const NOW = new Date("2026-12-10T15:00:00Z"); // 10:00 in Bogota
const OPEN_RULES: MoveRules = {
  maxMovesPerDay: null,
  allowedStartMinute: null,
  allowedEndMinute: null,
  blackoutDates: [],
  leadTimeDays: null,
};

function body(over: Record<string, unknown> = {}) {
  return {
    unitId: UNIT,
    direction: "in",
    windowStart: "2026-12-20T14:00:00Z",
    windowEnd: "2026-12-20T18:00:00Z",
    companyName: "Mudanzas Andes",
    clientEventId: "evt-1",
    ...over,
  };
}

describe("state machine (spec M18 §4)", () => {
  const allowed: Array<[MoveStatus, MoveStatus]> = [
    ["requested", "approved"],
    ["requested", "rejected"],
    ["requested", "cancelled"],
    ["approved", "scheduled"],
    ["approved", "cancelled"],
    ["scheduled", "in_progress"],
    ["scheduled", "cancelled"],
    ["in_progress", "completed"],
  ];
  test("allowed transitions pass", () => {
    for (const [from, to] of allowed) expect(canTransitionMove(from, to)).toBe(true);
  });
  test("every other pair is refused, including cancel from in_progress and anything out of a terminal state", () => {
    const pairs = MOVE_STATUSES.flatMap((from) => MOVE_STATUSES.map((to) => [from, to] as const));
    for (const [from, to] of pairs) {
      const ok = allowed.some(([f, t]) => f === from && t === to);
      expect(canTransitionMove(from, to)).toBe(ok);
    }
    expect(canTransitionMove("in_progress", "cancelled")).toBe(false);
    expect(canTransitionMove("completed", "requested")).toBe(false);
  });
});

describe("America/Bogota calendar (fixed UTC-5)", () => {
  test("day and minute of day follow local time, not UTC", () => {
    expect(bogotaDay(new Date("2026-12-10T04:59:00Z"))).toBe("2026-12-09");
    expect(bogotaDay(new Date("2026-12-10T05:00:00Z"))).toBe("2026-12-10");
    expect(bogotaMinuteOfDay(new Date("2026-12-10T13:30:00Z"))).toBe(8 * 60 + 30);
  });
  test("day bounds are [start, end) of the local day", () => {
    const { start, end } = bogotaDayBounds("2026-12-10");
    expect(start.toISOString()).toBe("2026-12-10T05:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-11T05:00:00.000Z");
  });
  test("minuteToClock renders HH:MM and null stays null", () => {
    expect(minuteToClock(8 * 60 + 5)).toBe("08:05");
    expect(minuteToClock(null)).toBeNull();
  });
});

describe("validateMoveRequestInput", () => {
  test("accepts a valid body and normalizes the plate", () => {
    const parsed = validateMoveRequestInput(body({ vehiclePlate: " abc-123 ", companyName: "  Mudanzas Andes " }));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.plate).toBe("ABC123");
      expect(parsed.value.companyName).toBe("Mudanzas Andes");
      expect(parsed.value.direction).toBe("in");
    }
  });
  test("refuses each malformed field with a stable code", () => {
    const cases: Array<[unknown, string]> = [
      ["{", "invalid_body"],
      [body({ unitId: "x" }), "invalid_unit_id"],
      [body({ direction: "both" }), "invalid_direction"],
      [body({ windowStart: "2026-12-20T14:00:00" }), "invalid_window"],
      [body({ windowEnd: "2026-12-20T13:00:00Z" }), "invalid_window"],
      [body({ windowEnd: "2026-12-21T06:00:00Z" }), "window_crosses_day"],
      [body({ companyName: "   " }), "invalid_company"],
      [body({ vehiclePlate: "AB" }), "invalid_plate"],
      [body({ vehiclePlate: 12345 }), "invalid_plate"],
      [body({ clientEventId: "" }), "invalid_client_event_id"],
    ];
    for (const [input, code] of cases) {
      expect(validateMoveRequestInput(input)).toEqual({ ok: false, error: code });
    }
  });
  test("an empty plate string means no vehicle", () => {
    const parsed = validateMoveRequestInput(body({ vehiclePlate: "" }));
    expect(parsed.ok && parsed.value.plate).toBeNull();
  });
});

describe("decideMoveWindow (RN-1, RN-2, RN-3 and allowed hours)", () => {
  const window = (start: string, end: string) => ({ windowStart: new Date(start), windowEnd: new Date(end) });
  const day = "2026-12-20";

  test("open rules accept any future window", () => {
    expect(decideMoveWindow({ rules: OPEN_RULES, window: window(`${day}T14:00:00Z`, `${day}T18:00:00Z`), now: NOW, activeOnDay: 99 })).toEqual({ ok: true });
  });
  test("a window that already started is refused", () => {
    expect(decideMoveWindow({ rules: OPEN_RULES, window: window("2026-12-10T14:00:00Z", "2026-12-10T18:00:00Z"), now: NOW, activeOnDay: 0 })).toEqual({ ok: false, error: "window_in_past" });
  });
  test("quota: active count at the limit refuses, one below accepts", () => {
    const rules = { ...OPEN_RULES, maxMovesPerDay: 2 };
    const w = window(`${day}T14:00:00Z`, `${day}T18:00:00Z`);
    expect(decideMoveWindow({ rules, window: w, now: NOW, activeOnDay: 1 })).toEqual({ ok: true });
    expect(decideMoveWindow({ rules, window: w, now: NOW, activeOnDay: 2 })).toEqual({ ok: false, error: "quota_exceeded" });
  });
  test("lead time: window closer than the minimum days is refused", () => {
    const rules = { ...OPEN_RULES, leadTimeDays: 15 };
    expect(decideMoveWindow({ rules, window: window(`${day}T14:00:00Z`, `${day}T18:00:00Z`), now: NOW, activeOnDay: 0 })).toEqual({ ok: false, error: "lead_time" });
    expect(decideMoveWindow({ rules, window: window("2026-12-30T14:00:00Z", "2026-12-30T18:00:00Z"), now: NOW, activeOnDay: 0 })).toEqual({ ok: true });
  });
  test("blackout (RN-2) uses the Bogota day of the start", () => {
    const rules = { ...OPEN_RULES, blackoutDates: [day] };
    expect(decideMoveWindow({ rules, window: window(`${day}T14:00:00Z`, `${day}T18:00:00Z`), now: NOW, activeOnDay: 0 })).toEqual({ ok: false, error: "blackout_date" });
    expect(decideMoveWindow({ rules, window: window("2026-12-21T14:00:00Z", "2026-12-21T18:00:00Z"), now: NOW, activeOnDay: 0 })).toEqual({ ok: true });
  });
  test("allowed hours: window outside [start, end] in Bogota time is refused", () => {
    const rules = { ...OPEN_RULES, allowedStartMinute: 8 * 60, allowedEndMinute: 17 * 60 };
    expect(decideMoveWindow({ rules, window: window(`${day}T13:00:00Z`, `${day}T16:00:00Z`), now: NOW, activeOnDay: 0 })).toEqual({ ok: true });
    expect(decideMoveWindow({ rules, window: window(`${day}T12:00:00Z`, `${day}T16:00:00Z`), now: NOW, activeOnDay: 0 })).toEqual({ ok: false, error: "outside_allowed_hours" });
    expect(decideMoveWindow({ rules, window: window(`${day}T13:00:00Z`, `${day}T23:00:00Z`), now: NOW, activeOnDay: 0 })).toEqual({ ok: false, error: "outside_allowed_hours" });
  });
  test("checks run in order: lead time before blackout before hours before quota", () => {
    const rules: MoveRules = { maxMovesPerDay: 1, allowedStartMinute: 0, allowedEndMinute: 60, blackoutDates: [day], leadTimeDays: 30 };
    expect(decideMoveWindow({ rules, window: window(`${day}T14:00:00Z`, `${day}T18:00:00Z`), now: NOW, activeOnDay: 5 })).toEqual({ ok: false, error: "lead_time" });
    expect(decideMoveWindow({ rules: { ...rules, leadTimeDays: null }, window: window(`${day}T14:00:00Z`, `${day}T18:00:00Z`), now: NOW, activeOnDay: 5 })).toEqual({ ok: false, error: "blackout_date" });
  });
});

describe("validateMovePolicyInput (full replacement, NULL means off)", () => {
  test("empty body is a valid policy with every rule off", () => {
    expect(validateMovePolicyInput({})).toEqual({
      ok: true,
      value: { maxMovesPerDay: null, allowedStartMinute: null, allowedEndMinute: null, blackoutDates: [], leadTimeDays: null },
    });
  });
  test("valid values are normalized (hours to minutes, dates sorted)", () => {
    const parsed = validateMovePolicyInput({
      maxMovesPerDay: 2,
      allowedStart: "08:00",
      allowedEnd: "17:30",
      blackoutDates: ["2026-12-25", "2026-12-24"],
      leadTimeDays: 3,
    });
    expect(parsed).toEqual({
      ok: true,
      value: { maxMovesPerDay: 2, allowedStartMinute: 480, allowedEndMinute: 1050, blackoutDates: ["2026-12-24", "2026-12-25"], leadTimeDays: 3 },
    });
  });
  test("refuses bad values with stable codes", () => {
    const cases: Array<[unknown, string]> = [
      [{ maxMovesPerDay: 0 }, "invalid_max_moves_per_day"],
      [{ maxMovesPerDay: 1.5 }, "invalid_max_moves_per_day"],
      [{ leadTimeDays: -1 }, "invalid_lead_time_days"],
      [{ allowedStart: "08:00" }, "invalid_hours"],
      [{ allowedStart: "17:00", allowedEnd: "08:00" }, "invalid_hours"],
      [{ allowedStart: "25:00", allowedEnd: "26:00" }, "invalid_hours"],
      [{ blackoutDates: ["2026-02-30"] }, "invalid_blackout_dates"],
      [{ blackoutDates: ["2026-12-24", "2026-12-24"] }, "invalid_blackout_dates"],
      [{ blackoutDates: "2026-12-24" }, "invalid_blackout_dates"],
      [null, "invalid_body"],
    ];
    for (const [input, code] of cases) expect(validateMovePolicyInput(input)).toEqual({ ok: false, error: code });
  });
});

describe("plate, token and small validators", () => {
  test("normalizePlate uppercases, strips separators, and checks the shape", () => {
    expect(normalizePlate("abc 123")).toBe("ABC123");
    expect(normalizePlate("ab-c12d")).toBe("ABC12D");
    expect(normalizePlate("12")).toBeNull();
    expect(normalizePlate("ABC!!!")).toBeNull();
  });
  test("hashPlate is deterministic per key and differs across keys and never equals the clear plate", () => {
    const key = "k".repeat(32);
    const a = hashPlate("ABC123", key);
    expect(a).toBe(hashPlate("ABC123", key));
    expect(a).not.toBe(hashPlate("ABC123", "j".repeat(32)));
    expect(a).not.toContain("ABC123");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
  test("gate token: 43 base64url chars, stored hash is its SHA-256 and differs from the token", () => {
    const { token, tokenHash } = newGateToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokenHash).toBe(hashGateToken(token));
    expect(tokenHash).not.toBe(token);
    expect(newGateToken().token).not.toBe(token);
  });
  test("reject reason is required and trimmed", () => {
    expect(validateDecisionReason({ reason: "  falta póliza  " })).toEqual({ ok: true, value: "falta póliza" });
    expect(validateDecisionReason({ reason: " " })).toEqual({ ok: false, error: "reason_required" });
  });
  test("unitRequestable needs the membership role and the matching context role", () => {
    expect(unitRequestable("copropietario", ["copropietario"])).toBe(true);
    expect(unitRequestable("residente", ["residente"])).toBe(true);
    expect(unitRequestable("copropietario", ["residente"])).toBe(false);
    expect(unitRequestable("residente", ["copropietario"])).toBe(false);
  });
});
