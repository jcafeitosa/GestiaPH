// M65 slice 11: pure rules for security alerts. No database needed.
import { describe, expect, test } from "bun:test";
import { canRaiseAlert, isPanicInCooldown, MAX_ALERT_MESSAGE_LENGTH, validateAlertInput } from "./alert-rules.ts";

describe("security alert input", () => {
  test("panic accepts no message and no location", () => {
    expect(validateAlertInput({ kind: "panic" })).toEqual({
      ok: true,
      value: { kind: "panic", message: null, location: null },
    });
  });

  test("emergency broadcast requires a non-empty message", () => {
    expect(validateAlertInput({ kind: "emergency_broadcast", message: "   " })).toEqual({ ok: false, error: "messageRequired" });
    expect(validateAlertInput({ kind: "emergency_broadcast" })).toEqual({ ok: false, error: "messageRequired" });
  });

  test("trims text and rejects unknown kinds", () => {
    expect(validateAlertInput({ kind: "emergency_broadcast", message: "  Evacuar  ", location: " Torre 2 " })).toEqual({
      ok: true,
      value: { kind: "emergency_broadcast", message: "Evacuar", location: "Torre 2" },
    });
    expect(validateAlertInput({ kind: "fire" })).toEqual({ ok: false, error: "invalidKind" });
    expect(validateAlertInput(null)).toEqual({ ok: false, error: "invalidBody" });
  });

  test("enforces the message length limit", () => {
    const tooLong = "x".repeat(MAX_ALERT_MESSAGE_LENGTH + 1);
    expect(validateAlertInput({ kind: "panic", message: tooLong })).toEqual({ ok: false, error: "invalidMessage" });
  });
});

describe("security alert roles", () => {
  test("any coproperty member may press panic", () => {
    expect(canRaiseAlert("panic", ["residente"])).toBe(true);
    expect(canRaiseAlert("panic", [])).toBe(false);
  });

  test("only porteria, staff and admin_ph may broadcast", () => {
    expect(canRaiseAlert("emergency_broadcast", ["porteria"])).toBe(true);
    expect(canRaiseAlert("emergency_broadcast", ["staff"])).toBe(true);
    expect(canRaiseAlert("emergency_broadcast", ["admin_ph"])).toBe(true);
    expect(canRaiseAlert("emergency_broadcast", ["residente", "copropietario"])).toBe(false);
  });
});

describe("panic cooldown", () => {
  test("blocks a second panic within the cooldown and allows it after", () => {
    const now = new Date("2026-12-10T17:00:00Z");
    expect(isPanicInCooldown(null, now)).toBe(false);
    expect(isPanicInCooldown(new Date("2026-12-10T16:59:45Z"), now)).toBe(true);
    expect(isPanicInCooldown(new Date("2026-12-10T16:59:00Z"), now)).toBe(false);
  });
});
