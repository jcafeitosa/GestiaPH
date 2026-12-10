// M4 parcel rules as pure functions. Each test fails with a plausible defect if the rule is removed or inverted.
import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
  PARCEL_POLICY,
  canLookupParcelsByUnit,
  seesAllUnits,
  canRegisterParcel,
  canViewPendingQueue,
  checkDeliveryProof,
  checkRecipientUnit,
  checkTransition,
  isOverdue,
  isRepeatNotify,
  isReturnDue,
} from "./parcel-policy.ts";

const H = 60 * 60 * 1000;
const D = 24 * H;
const now = new Date("2026-12-10T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

describe("RN-2: transitions", () => {
  test("received -> notified by portería", () => {
    expect(checkTransition("received", "notify", [Role.PORTERIA])).toEqual({ ok: true });
  });
  test("received -> notified by admin_ph", () => {
    expect(checkTransition("received", "notify", [Role.ADMIN_PH])).toEqual({ ok: true });
  });
  test("received -> returned directly is invalid (T-2)", () => {
    expect(checkTransition("received", "return", [Role.ADMIN_PH])).toEqual({ ok: false, code: "invalid_transition" });
  });
  test("notified -> delivered by portería", () => {
    expect(checkTransition("notified", "deliver", [Role.PORTERIA])).toEqual({ ok: true });
  });
  test("notified -> returned by admin_ph", () => {
    expect(checkTransition("notified", "return", [Role.ADMIN_PH])).toEqual({ ok: true });
  });
  test("delivered -> notified is invalid (T-3)", () => {
    expect(checkTransition("delivered", "notify", [Role.PORTERIA])).toEqual({ ok: false, code: "invalid_transition" });
  });
  test("returned is terminal for deliver and return", () => {
    expect(checkTransition("returned", "deliver", [Role.PORTERIA])).toEqual({ ok: false, code: "invalid_transition" });
    expect(checkTransition("returned", "return", [Role.ADMIN_PH])).toEqual({ ok: false, code: "invalid_transition" });
  });
});

describe("section 3: who may act on a parcel", () => {
  test("only portería may deliver", () => {
    expect(checkTransition("notified", "deliver", [Role.ADMIN_PH])).toEqual({ ok: false, code: "forbidden_role" });
  });
  test("only admin_ph may return", () => {
    expect(checkTransition("notified", "return", [Role.PORTERIA])).toEqual({ ok: false, code: "forbidden_role" });
  });
  test("a resident may not notify", () => {
    expect(checkTransition("received", "notify", [Role.RESIDENTE])).toEqual({ ok: false, code: "forbidden_role" });
  });
  test("a wrong state wins over a wrong role: 409 not 403", () => {
    expect(checkTransition("received", "deliver", [Role.RESIDENTE])).toEqual({ ok: false, code: "invalid_transition" });
  });
});

describe("RN-4: repeated notify", () => {
  test("notifying an already notified parcel is a no-op", () => {
    expect(isRepeatNotify("notified")).toBe(true);
  });
  test("a received parcel must be sent", () => {
    expect(isRepeatNotify("received")).toBe(false);
  });
});

describe("registration and read roles", () => {
  test("only portería registers at the gate", () => {
    expect(canRegisterParcel([Role.PORTERIA])).toBe(true);
    expect(canRegisterParcel([Role.ADMIN_PH])).toBe(false);
    expect(canRegisterParcel([Role.STAFF])).toBe(false);
    expect(canRegisterParcel([Role.RESIDENTE])).toBe(false);
  });
  test("pending queue is for portería and admin_ph", () => {
    expect(canViewPendingQueue([Role.PORTERIA])).toBe(true);
    expect(canViewPendingQueue([Role.ADMIN_PH])).toBe(true);
    expect(canViewPendingQueue([Role.RESIDENTE])).toBe(false);
  });
  test("residents and copropietarios may look up, but only their own units (scope applied by the handler)", () => {
    expect(canLookupParcelsByUnit([Role.RESIDENTE])).toBe(true);
    expect(canLookupParcelsByUnit([Role.COPROPIETARIO])).toBe(true);
    expect(seesAllUnits([Role.RESIDENTE])).toBe(false);
    expect(seesAllUnits([Role.COPROPIETARIO])).toBe(false);
  });
  test("a role outside the lookup list is refused", () => {
    expect(canLookupParcelsByUnit([Role.CONSEJERO])).toBe(false);
  });
  test("staff roles may look up a unit", () => {
    expect(canLookupParcelsByUnit([Role.PORTERIA])).toBe(true);
    expect(canLookupParcelsByUnit([Role.ADMIN_PH])).toBe(true);
    expect(canLookupParcelsByUnit([Role.STAFF])).toBe(true);
  });
});

describe("RN-3 / D-6: delivery proof", () => {
  test("delivery without the recipient's name is refused", () => {
    expect(checkDeliveryProof("", { method: "otp", otpCode: "123456" })).toEqual({
      ok: false,
      code: "delivery_proof_required",
    });
    expect(checkDeliveryProof("   ", { method: "otp", otpCode: "123456" })).toEqual({
      ok: false,
      code: "delivery_proof_required",
    });
  });
  test("delivery without any proof is refused", () => {
    expect(checkDeliveryProof("Ana Pérez", null)).toEqual({ ok: false, code: "delivery_proof_required" });
  });
  test("OTP proof needs a code", () => {
    expect(checkDeliveryProof("Ana Pérez", { method: "otp", otpCode: "" })).toEqual({
      ok: false,
      code: "delivery_proof_required",
    });
  });
  test("signature proof needs a reference", () => {
    expect(checkDeliveryProof("Ana Pérez", { method: "signature", signatureRef: " " })).toEqual({
      ok: false,
      code: "delivery_proof_required",
    });
  });
  test("name plus either proof is accepted", () => {
    expect(checkDeliveryProof("Ana Pérez", { method: "otp", otpCode: "123456" })).toEqual({ ok: true });
    expect(checkDeliveryProof("Ana Pérez", { method: "signature", signatureRef: "sig-1" })).toEqual({ ok: true });
  });
});

describe("RN-7 / D-5: overdue after 72 h", () => {
  test("the threshold is 72 hours", () => {
    expect(PARCEL_POLICY.overdueAfterMs).toBe(72 * H);
  });
  test("a notified parcel at 73 h is overdue (T-9)", () => {
    expect(isOverdue("notified", ago(73 * H), now)).toBe(true);
  });
  test("a notified parcel at 71 h is not overdue (T-9)", () => {
    expect(isOverdue("notified", ago(71 * H), now)).toBe(false);
  });
  test("exactly 72 h is not overdue: the rule is strictly more than 72 h", () => {
    expect(isOverdue("notified", ago(72 * H), now)).toBe(false);
  });
  test("a delivered parcel is never overdue", () => {
    expect(isOverdue("delivered", ago(10 * D), now)).toBe(false);
  });
});

describe("RN-5: automatic return", () => {
  test("no return is due while the deadline is undecided (null)", () => {
    expect(PARCEL_POLICY.returnAfterDays).toBeNull();
    expect(isReturnDue("notified", ago(30 * D), now)).toBe(false);
  });
  test("when a coproperty sets a deadline, it applies from notification", () => {
    expect(isReturnDue("notified", ago(5 * D), now, 5)).toBe(true);
    expect(isReturnDue("notified", ago(4 * D), now, 5)).toBe(false);
  });
  test("a delivered parcel is never returned", () => {
    expect(isReturnDue("delivered", ago(30 * D), now, 5)).toBe(false);
  });
});

describe("RN-6: recipient unit", () => {
  test("trims and keeps a valid unit", () => {
    expect(checkRecipientUnit("  1204 ")).toEqual({ ok: true, unit: "1204" });
  });
  test("empty, non-string and over-long units are refused", () => {
    expect(checkRecipientUnit("")).toEqual({ ok: false, code: "validation_error" });
    expect(checkRecipientUnit(1204)).toEqual({ ok: false, code: "validation_error" });
    expect(checkRecipientUnit("x".repeat(PARCEL_POLICY.maxRecipientUnitLength + 1))).toEqual({
      ok: false,
      code: "validation_error",
    });
  });
});
