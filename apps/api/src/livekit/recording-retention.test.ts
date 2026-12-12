import { describe, expect, test } from "bun:test";
import { loadRetentionDefaults, RECORDING_DEFAULTS, recordingRequiresConsent } from "./recording-retention.ts";

describe("recording defaults (provisional)", () => {
  test("intercom is off by default, needs an audible notice and keeps 30 days", () => {
    const d = RECORDING_DEFAULTS.intercom!;
    expect(d.enabledByDefault).toBe(false);
    expect(d.requiresAudibleNotice).toBe(true);
    expect(d.retention).toEqual({ mode: "days", days: 30 });
    expect(d.provisional).toBe(true);
  });

  test("assembly needs prior consent and a visible indicator, keeps until the acta is signed (max 365 days)", () => {
    const d = RECORDING_DEFAULTS.assembly!;
    expect(d.requiresPriorConsent).toBe(true);
    expect(d.requiresVisibleIndicator).toBe(true);
    expect(d.retention).toEqual({ mode: "until_acta_signed", maxDays: 365 });
  });

  test("every recordable kind requires prior consent, the intercom included (CISO P1)", () => {
    for (const d of Object.values(RECORDING_DEFAULTS)) expect(d.requiresPriorConsent).toBe(true);
    expect(RECORDING_DEFAULTS.intercom!.requiresPriorConsent).toBe(true);
  });

  test("recordingRequiresConsent is true for every room kind, listed or not", () => {
    for (const kind of ["intercom", "assembly", "support", "on_call", "walkie"] as const) {
      expect(recordingRequiresConsent(kind)).toBe(true);
    }
  });

  test("every recording kind hashes the file for integrity", () => {
    expect(RECORDING_DEFAULTS.assembly!.requiresIntegrityHash).toBe(true);
    expect(RECORDING_DEFAULTS.intercom!.requiresIntegrityHash).toBe(true);
  });
});

describe("loadRetentionDefaults", () => {
  test("no env keeps the provisional defaults", () => {
    expect(loadRetentionDefaults({}).intercom?.retention).toEqual({ mode: "days", days: 30 });
  });

  test("env overrides the intercom days, within the bounds", () => {
    expect(loadRetentionDefaults({ LIVEKIT_RETENTION_DAYS_INTERCOM: "14" }).intercom?.retention).toEqual({
      mode: "days",
      days: 14,
    });
  });

  test("refuses a value above the 365-day ceiling or not a whole number", () => {
    expect(() => loadRetentionDefaults({ LIVEKIT_RETENTION_DAYS_ASSEMBLY_MAX: "400" })).toThrow(RangeError);
    expect(() => loadRetentionDefaults({ LIVEKIT_RETENTION_DAYS_INTERCOM: "1.5" })).toThrow(RangeError);
    expect(() => loadRetentionDefaults({ LIVEKIT_RETENTION_DAYS_INTERCOM: "0" })).toThrow(RangeError);
  });

  test("does not mutate the shared defaults", () => {
    loadRetentionDefaults({ LIVEKIT_RETENTION_DAYS_INTERCOM: "7" });
    expect(RECORDING_DEFAULTS.intercom?.retention).toEqual({ mode: "days", days: 30 });
  });
});
