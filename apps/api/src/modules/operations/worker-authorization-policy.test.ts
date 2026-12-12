// M72 worker authorization rules. Every instant is explicit (no clock reads). Bogota is UTC-5, so a local
// wall-clock time T on date D is the UTC instant D T+5h. Weekdays used: 2030-06-03 Monday, 06-07 Friday,
// 06-08 Saturday, 06-09 Sunday. Each test fails if the rule it names is removed or inverted.
import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
  ALL_WEEKDAYS_MASK,
  WORKER_POLICY,
  addDays,
  autoExitAt,
  canOperateGate,
  canRequestAuthorization,
  checkAuthorizationTransition,
  checkNoActiveAuthorization,
  checkOverride,
  checkRequestPeriod,
  checkRequestSchedule,
  checkSupplierLink,
  daysBetween,
  decideEntry,
  documentLookupKey,
  hasWeekday,
  initialStatusFor,
  isDateKey,
  isInside,
  isInWindow,
  isValidWindow,
  normalizeDocumentNumber,
  pickDenialReason,
  revokerRole,
  toLocal,
  weekdayMask,
  weekdayOf,
  windowDateKey,
  type AuthorizationSnapshot,
  type TimeWindow,
} from "./worker-authorization-policy.ts";

const OFFSET = -300; // America/Bogota
/** Local wall-clock (Bogota) to an instant. */
const bogota = (date: string, hhmm: string): Date => new Date(Date.parse(`${date}T${hhmm}:00Z`) + 5 * 60 * 60 * 1000);

const MON_TO_FRI = weekdayMask([1, 2, 3, 4, 5]);
const FRIDAY = weekdayMask([5]);
const DAY_WINDOW: TimeWindow = { startMinute: 8 * 60, endMinute: 18 * 60 };
const NIGHT_WINDOW: TimeWindow = { startMinute: 20 * 60, endMinute: 2 * 60 };

function auth(overrides: Partial<AuthorizationSnapshot> = {}): AuthorizationSnapshot {
  return {
    status: "approved",
    validFrom: "2030-06-01",
    validTo: "2030-06-30",
    weekdays: MON_TO_FRI,
    window: DAY_WINDOW,
    supplierBlocked: false,
    ...overrides,
  };
}

describe("time zone: local wall clock from an explicit offset", () => {
  test("converts a UTC instant to the Bogota date, weekday and minute of the day", () => {
    // 04:30 UTC on Monday is 23:30 on Sunday in Bogota.
    expect(toLocal(new Date("2030-06-03T04:30:00Z"), OFFSET)).toEqual({
      dateKey: "2030-06-02",
      weekday: 0,
      minuteOfDay: 23 * 60 + 30,
    });
  });

  test("a different offset gives a different local date (the offset is a parameter, not a constant)", () => {
    expect(toLocal(new Date("2030-06-03T04:30:00Z"), 0).dateKey).toBe("2030-06-03");
  });

  test("isDateKey accepts a real calendar day and refuses an impossible one", () => {
    expect(isDateKey("2030-02-28")).toBe(true);
    expect(isDateKey("2030-02-30")).toBe(false);
    expect(isDateKey("30/06/2030")).toBe(false);
  });

  test("addDays and daysBetween cross month boundaries", () => {
    expect(addDays("2030-06-30", 1)).toBe("2030-07-01");
    expect(daysBetween("2030-06-01", "2030-06-30")).toBe(29);
    expect(daysBetween("2030-06-05", "2030-06-01")).toBe(-4);
  });
});

describe("weekday bitmask and daily window", () => {
  test("bit n is weekday n (0 = Sunday): Monday to Friday does not include the weekend", () => {
    expect(hasWeekday(MON_TO_FRI, 1)).toBe(true);
    expect(hasWeekday(MON_TO_FRI, 5)).toBe(true);
    expect(hasWeekday(MON_TO_FRI, 6)).toBe(false);
    expect(hasWeekday(MON_TO_FRI, 0)).toBe(false);
    expect(weekdayMask([0, 1, 2, 3, 4, 5, 6])).toBe(ALL_WEEKDAYS_MASK);
  });

  test("a mask needs at least one day and only the seven weekday bits", () => {
    expect(checkRequestSchedule({ weekdays: 0, window: DAY_WINDOW })).toEqual({ ok: false, code: "invalid_weekdays" });
    expect(checkRequestSchedule({ weekdays: 128, window: DAY_WINDOW })).toEqual({ ok: false, code: "invalid_weekdays" });
  });

  test("a normal window includes its start and excludes its end", () => {
    expect(isInWindow(8 * 60, DAY_WINDOW)).toBe(true);
    expect(isInWindow(18 * 60 - 1, DAY_WINDOW)).toBe(true);
    expect(isInWindow(18 * 60, DAY_WINDOW)).toBe(false);
    expect(isInWindow(7 * 60 + 59, DAY_WINDOW)).toBe(false);
  });

  test("a window that crosses midnight covers the evening and the early morning, not the gap", () => {
    expect(isInWindow(19 * 60 + 59, NIGHT_WINDOW)).toBe(false);
    expect(isInWindow(20 * 60, NIGHT_WINDOW)).toBe(true);
    expect(isInWindow(60, NIGHT_WINDOW)).toBe(true);
    expect(isInWindow(2 * 60, NIGHT_WINDOW)).toBe(false);
    expect(isInWindow(12 * 60, NIGHT_WINDOW)).toBe(false);
  });

  test("start equal to end is refused; end 0 with a late start means until midnight", () => {
    expect(isValidWindow({ startMinute: 480, endMinute: 480 })).toBe(false);
    expect(isValidWindow({ startMinute: 1200, endMinute: 0 })).toBe(true);
    expect(isValidWindow({ startMinute: 1440, endMinute: 0 })).toBe(false);
  });

  test("after midnight, a crossing window belongs to the previous day (the shift date)", () => {
    const sat0100 = toLocal(bogota("2030-06-08", "01:00"), OFFSET);
    expect(windowDateKey(sat0100, NIGHT_WINDOW)).toBe("2030-06-07");
    const fri2100 = toLocal(bogota("2030-06-07", "21:00"), OFFSET);
    expect(windowDateKey(fri2100, NIGHT_WINDOW)).toBe("2030-06-07");
    expect(windowDateKey(toLocal(bogota("2030-06-07", "12:00"), OFFSET), NIGHT_WINDOW)).toBeNull();
  });
});

describe("RN-4 entry decision", () => {
  test("allowed inside the weekday, the window and the period", () => {
    expect(decideEntry(auth(), bogota("2030-06-03", "10:00"), OFFSET)).toEqual({ allowed: true, windowDate: "2030-06-03" });
  });

  test("outside_window on a weekend day even inside the hours", () => {
    expect(decideEntry(auth(), bogota("2030-06-08", "10:00"), OFFSET)).toEqual({ allowed: false, reason: "outside_window" });
  });

  test("outside_window before the window opens and after it closes", () => {
    expect(decideEntry(auth(), bogota("2030-06-03", "07:59"), OFFSET)).toEqual({ allowed: false, reason: "outside_window" });
    expect(decideEntry(auth(), bogota("2030-06-03", "18:00"), OFFSET)).toEqual({ allowed: false, reason: "outside_window" });
  });

  test("midnight crossing uses the shift day: Saturday 01:00 belongs to a Friday-only night window", () => {
    const fridayNight = auth({ weekdays: FRIDAY, window: NIGHT_WINDOW, validFrom: "2030-06-01", validTo: "2030-06-30" });
    // A defect that checks the clock date (Saturday) would deny this entry.
    expect(decideEntry(fridayNight, bogota("2030-06-08", "01:00"), OFFSET)).toEqual({ allowed: true, windowDate: "2030-06-07" });
    expect(decideEntry(fridayNight, bogota("2030-06-07", "21:00"), OFFSET).allowed).toBe(true);
    // Saturday evening starts a Saturday shift, which the Friday mask does not include.
    expect(decideEntry(fridayNight, bogota("2030-06-08", "21:00"), OFFSET)).toEqual({ allowed: false, reason: "outside_window" });
    // Sunday 01:00 is the Saturday shift again.
    expect(decideEntry(fridayNight, bogota("2030-06-09", "01:00"), OFFSET)).toEqual({ allowed: false, reason: "outside_window" });
  });

  test("the period is checked on the shift date: the validTo day stays valid until the window ends", () => {
    const fridayOnly = auth({ weekdays: FRIDAY, window: NIGHT_WINDOW, validFrom: "2030-06-01", validTo: "2030-06-07" });
    expect(decideEntry(fridayOnly, bogota("2030-06-08", "01:00"), OFFSET).allowed).toBe(true);
    // Saturday 21:00 starts a shift after validTo: expired wins over the weekday check (period comes first).
    expect(decideEntry(fridayOnly, bogota("2030-06-08", "21:00"), OFFSET)).toEqual({ allowed: false, reason: "expired" });
  });

  test("outside_period before validFrom; expired after validTo", () => {
    const later = auth({ validFrom: "2030-06-10", validTo: "2030-06-20" });
    expect(decideEntry(later, bogota("2030-06-03", "10:00"), OFFSET)).toEqual({ allowed: false, reason: "outside_period" });
    expect(decideEntry(auth({ validTo: "2030-06-02" }), bogota("2030-06-03", "10:00"), OFFSET)).toEqual({
      allowed: false,
      reason: "expired",
    });
  });

  test("status first: revoked beats everything, supplier revocation is inherited (RN-8)", () => {
    expect(decideEntry(auth({ status: "revoked", validTo: "2030-06-02" }), bogota("2030-06-03", "10:00"), OFFSET)).toEqual({
      allowed: false,
      reason: "revoked",
    });
    expect(decideEntry(auth({ supplierBlocked: true }), bogota("2030-06-03", "10:00"), OFFSET)).toEqual({
      allowed: false,
      reason: "revoked",
    });
  });

  test("requested and rejected never allow entry; a stored expired status is expired", () => {
    expect(decideEntry(auth({ status: "requested" }), bogota("2030-06-03", "10:00"), OFFSET)).toEqual({
      allowed: false,
      reason: "not_authorized",
    });
    expect(decideEntry(auth({ status: "rejected" }), bogota("2030-06-03", "10:00"), OFFSET)).toEqual({
      allowed: false,
      reason: "not_authorized",
    });
    expect(decideEntry(auth({ status: "expired" }), bogota("2030-06-03", "10:00"), OFFSET)).toEqual({
      allowed: false,
      reason: "expired",
    });
  });

  test("pickDenialReason keeps the most specific reason across several authorizations", () => {
    expect(pickDenialReason(["revoked", "outside_window", "not_authorized"])).toBe("outside_window");
    expect(pickDenialReason(["revoked", "not_authorized"])).toBe("revoked");
    expect(pickDenialReason([])).toBe("not_authorized");
  });
});

describe("RN-6 auto exit (D-5): window end plus grace", () => {
  test("a day window entered in the morning exits 60 minutes after 18:00 local", () => {
    const exit = autoExitAt(bogota("2030-06-03", "10:00"), DAY_WINDOW, OFFSET);
    expect(exit.toISOString()).toBe(bogota("2030-06-03", "19:00").toISOString());
    expect(WORKER_POLICY.exitGraceMinutes).toBe(60);
  });

  test("a midnight-crossing window exits on the next day, both before and after midnight", () => {
    const expected = bogota("2030-06-04", "03:00").toISOString(); // 02:00 + 60 min
    expect(autoExitAt(bogota("2030-06-03", "23:00"), NIGHT_WINDOW, OFFSET).toISOString()).toBe(expected);
    expect(autoExitAt(bogota("2030-06-04", "01:00"), NIGHT_WINDOW, OFFSET).toISOString()).toBe(expected);
  });

  test("an exception entry outside the window exits at the end of its own local day window", () => {
    const exit = autoExitAt(bogota("2030-06-03", "22:00"), DAY_WINDOW, OFFSET, 0);
    expect(exit.toISOString()).toBe(bogota("2030-06-03", "18:00").toISOString());
  });
});

describe("RN-2 / RN-3 status machine and who may move it", () => {
  test("approval and rejection are for the administration only", () => {
    expect(checkAuthorizationTransition("requested", "approved", "admin")).toEqual({ ok: true });
    expect(checkAuthorizationTransition("requested", "approved", "resident")).toEqual({ ok: false, code: "forbidden" });
    expect(checkAuthorizationTransition("requested", "rejected", "porteria")).toEqual({ ok: false, code: "forbidden" });
  });

  test("terminal states never move again", () => {
    expect(checkAuthorizationTransition("rejected", "approved", "admin")).toEqual({ ok: false, code: "invalid_transition" });
    expect(checkAuthorizationTransition("revoked", "approved", "admin")).toEqual({ ok: false, code: "invalid_transition" });
    expect(checkAuthorizationTransition("expired", "revoked", "admin", "motivo")).toEqual({
      ok: false,
      code: "invalid_transition",
    });
  });

  test("the resident revokes without a reason; the administration needs one", () => {
    expect(checkAuthorizationTransition("approved", "revoked", "resident")).toEqual({ ok: true });
    expect(checkAuthorizationTransition("approved", "revoked", "admin")).toEqual({ ok: false, code: "reason_required" });
    expect(checkAuthorizationTransition("approved", "revoked", "admin", "   ")).toEqual({ ok: false, code: "reason_required" });
    expect(checkAuthorizationTransition("approved", "revoked", "admin", "Dejó de trabajar")).toEqual({ ok: true });
  });

  test("the system alone expires an authorization", () => {
    expect(checkAuthorizationTransition("approved", "expired", "system")).toEqual({ ok: true });
    expect(checkAuthorizationTransition("approved", "expired", "admin")).toEqual({ ok: false, code: "forbidden" });
  });

  test("D-1: the approval mode of the coproperty sets the status at request time", () => {
    expect(initialStatusFor("auto")).toBe("approved");
    expect(initialStatusFor("admin")).toBe("requested");
    expect(WORKER_POLICY.defaultApprovalMode).toBe("auto");
  });
});

describe("who may request and revoke (section 2)", () => {
  const resident = [Role.RESIDENTE];
  test("a resident with a link to the unit may request for it", () => {
    expect(canRequestAuthorization({ roles: resident, unitLinks: ["unit-1"], unitId: "unit-1" })).toEqual({ ok: true });
  });

  test("the body unit_id is only a candidate: another unit is forbidden even for a resident", () => {
    expect(canRequestAuthorization({ roles: resident, unitLinks: ["unit-1"], unitId: "unit-2" })).toEqual({
      ok: false,
      code: "forbidden",
    });
  });

  test("the administration without a unit link cannot request (403, not a bypass)", () => {
    expect(canRequestAuthorization({ roles: [Role.ADMIN_PH], unitLinks: [], unitId: "unit-1" })).toEqual({
      ok: false,
      code: "forbidden",
    });
  });

  test("revocation: the administration any unit; the resident only their own; a porteria nobody", () => {
    expect(revokerRole({ roles: [Role.ADMIN_PH], unitLinks: [], unitId: "unit-9" })).toBe("admin");
    expect(revokerRole({ roles: [Role.COPROPIETARIO], unitLinks: ["unit-1"], unitId: "unit-1" })).toBe("resident");
    expect(revokerRole({ roles: [Role.RESIDENTE], unitLinks: ["unit-1"], unitId: "unit-2" })).toBeNull();
    expect(revokerRole({ roles: [Role.PORTERIA], unitLinks: [], unitId: "unit-1" })).toBeNull();
  });

  test("the gate belongs to the portería; staff and directors only read", () => {
    expect(canOperateGate([Role.PORTERIA])).toEqual({ ok: true });
    expect(canOperateGate([Role.STAFF])).toEqual({ ok: false, code: "forbidden" });
    expect(canOperateGate([Role.DIRECTOR])).toEqual({ ok: false, code: "forbidden" });
    expect(canOperateGate([Role.ADMIN_PH])).toEqual({ ok: false, code: "forbidden" });
  });
});

describe("RN-1 / D-2 request validity", () => {
  const now = bogota("2030-06-03", "10:00");

  test("a 90-day authorization is accepted and a 91-day one is too long (inclusive days)", () => {
    expect(checkRequestPeriod({ validFrom: "2030-06-03", validTo: addDays("2030-06-03", 89) }, now, OFFSET)).toEqual({
      ok: true,
    });
    expect(checkRequestPeriod({ validFrom: "2030-06-03", validTo: addDays("2030-06-03", 90) }, now, OFFSET)).toEqual({
      ok: false,
      code: "too_long",
    });
  });

  test("the cap is a parameter (per coproperty), not only the default", () => {
    expect(checkRequestPeriod({ validFrom: "2030-06-03", validTo: "2030-06-10" }, now, OFFSET, 5)).toEqual({
      ok: false,
      code: "too_long",
    });
  });

  test("a reversed or malformed period is invalid_range; one that ended before today is window_in_past", () => {
    expect(checkRequestPeriod({ validFrom: "2030-06-10", validTo: "2030-06-09" }, now, OFFSET)).toEqual({
      ok: false,
      code: "invalid_range",
    });
    expect(checkRequestPeriod({ validFrom: "2030-06-01", validTo: "2030-02-30" }, now, OFFSET)).toEqual({
      ok: false,
      code: "invalid_range",
    });
    expect(checkRequestPeriod({ validFrom: "2030-05-01", validTo: "2030-06-02" }, now, OFFSET)).toEqual({
      ok: false,
      code: "window_in_past",
    });
  });

  test("a period that has started and still runs today is accepted", () => {
    expect(checkRequestPeriod({ validFrom: "2030-05-20", validTo: "2030-06-03" }, now, OFFSET)).toEqual({ ok: true });
  });

  test("RN-8: a supplier-bound authorization needs an active supplier link", () => {
    expect(checkSupplierLink(null, false)).toEqual({ ok: true });
    expect(checkSupplierLink("sup-1", true)).toEqual({ ok: true });
    expect(checkSupplierLink("sup-1", false)).toEqual({ ok: false, code: "supplier_link_required" });
  });

  test("D-3: one active authorization per worker and unit", () => {
    expect(checkNoActiveAuthorization([{ status: "approved" }])).toEqual({ ok: false, code: "duplicate_authorization" });
    expect(checkNoActiveAuthorization([{ status: "requested" }])).toEqual({ ok: false, code: "duplicate_authorization" });
    expect(checkNoActiveAuthorization([{ status: "revoked" }, { status: "expired" }])).toEqual({ ok: true });
  });
});

describe("D-4 exception by the portería", () => {
  const porteria = [Role.PORTERIA];

  test("allowed for outside_window with a reason", () => {
    expect(checkOverride({ roles: porteria, denial: "outside_window", reason: "Emergencia en el apartamento" })).toEqual({ ok: true });
  });

  test("the reason is required", () => {
    expect(checkOverride({ roles: porteria, denial: "outside_period", reason: "  " })).toEqual({
      ok: false,
      code: "reason_required",
    });
  });

  test("never for revoked or not_authorized: a revocation is immediate and final", () => {
    expect(checkOverride({ roles: porteria, denial: "revoked", reason: "x" })).toEqual({ ok: false, code: "override_not_allowed" });
    expect(checkOverride({ roles: porteria, denial: "not_authorized", reason: "x" })).toEqual({
      ok: false,
      code: "override_not_allowed",
    });
  });

  test("not by the administration; the portería only", () => {
    expect(checkOverride({ roles: [Role.ADMIN_PH], denial: "outside_window", reason: "x" })).toEqual({
      ok: false,
      code: "forbidden",
    });
  });

  test("no exception when entry is already allowed", () => {
    expect(checkOverride({ roles: porteria, denial: null, reason: "x" })).toEqual({ ok: false, code: "override_not_needed" });
  });
});

describe("access log reading and document lookup key", () => {
  test("isInside follows entries, exceptions and exits in order", () => {
    expect(isInside(["entry"])).toBe(true);
    expect(isInside(["entry", "exit"])).toBe(false);
    expect(isInside(["entry", "exit", "entry"])).toBe(true);
    expect(isInside(["override"])).toBe(true);
    expect(isInside(["denied"])).toBe(false);
    expect(isInside(["denied", "entry", "denied"])).toBe(true);
  });

  test("normalization: separators and leading zeros are ignored; alphanumeric numbers stay", () => {
    expect(normalizeDocumentNumber(" 0012.345 ")).toBe("12345");
    expect(normalizeDocumentNumber("ce-123 456")).toBe("CE123456");
    expect(normalizeDocumentNumber("123")).toBeNull();
    expect(normalizeDocumentNumber(12345678)).toBeNull();
  });

  test("the blind index is computed on the normalized number: spaces, dots, dashes and case do not change it", () => {
    const pepper = "c".repeat(40);
    const base = { copropertyId: "11111111-1111-4111-8111-111111111111", documentType: "CE" as const };
    const plain = documentLookupKey({ ...base, documentNumber: "CE123456" }, pepper);
    expect(documentLookupKey({ ...base, documentNumber: "ce 123.456" }, pepper)).toBe(plain);
    expect(documentLookupKey({ ...base, documentNumber: " Ce-123-456 " }, pepper)).toBe(plain);
  });

  const pepperA = "a".repeat(40);
  const pepperB = "b".repeat(40);
  const CO_A = "11111111-1111-4111-8111-111111111111";
  const CO_B = "22222222-2222-4222-8222-222222222222";

  test("stable: the same coproperty, pepper and number always give the same key (leading zeros do not matter)", () => {
    const k1 = documentLookupKey({ copropertyId: CO_A, documentType: "CC", documentNumber: "1020304050" }, pepperA);
    const k2 = documentLookupKey({ copropertyId: CO_A, documentType: "CC", documentNumber: "01020304050" }, pepperA);
    expect(k1).toBe(k2);
    expect(k1).toMatch(/^[0-9a-f]{64}$/);
  });

  test("differs across coproperties, even with the same pepper", () => {
    const a = documentLookupKey({ copropertyId: CO_A, documentType: "CC", documentNumber: "1020304050" }, pepperA);
    const b = documentLookupKey({ copropertyId: CO_B, documentType: "CC", documentNumber: "1020304050" }, pepperA);
    expect(a).not.toBe(b);
  });

  test("differs with the pepper and with the document type", () => {
    const base = { copropertyId: CO_A, documentType: "CC" as const, documentNumber: "1020304050" };
    expect(documentLookupKey(base, pepperA)).not.toBe(documentLookupKey(base, pepperB));
    expect(documentLookupKey(base, pepperA)).not.toBe(documentLookupKey({ ...base, documentType: "CE" }, pepperA));
  });

  test("the key never contains the document number in clear", () => {
    const key = documentLookupKey({ copropertyId: CO_A, documentType: "CC", documentNumber: "1020304050" }, pepperA);
    expect(key).not.toContain("1020304050");
  });

  test("a short or missing pepper is refused (configuration error, not a weak key)", () => {
    expect(() => documentLookupKey({ copropertyId: CO_A, documentType: "CC", documentNumber: "1020304050" }, "short")).toThrow();
  });
});

// Keeps the `bogota` helper honest: it must agree with the offset used by the rules.
describe("test helper", () => {
  test("bogota() maps 10:00 local to 15:00 UTC", () => {
    expect(bogota("2030-06-03", "10:00").toISOString()).toBe("2030-06-03T15:00:00.000Z");
    expect(weekdayOf("2030-06-03")).toBe(1);
    expect(weekdayOf("2030-06-08")).toBe(6);
  });
});
