// M70 §5.2: el cliente recalcula la relectura hasta la medianoche local y valida la forma de la respuesta.
import { describe, expect, test } from "bun:test";
import { msUntilRotation } from "./guest-wifi.ts";

describe("msUntilRotation", () => {
  test("schedules the refresh at the local midnight plus a 1 s margin", () => {
    const now = Date.parse("2026-12-10T12:00:00Z");
    expect(msUntilRotation("2026-12-11T05:00:00.000Z", now)).toBe(17 * 3600_000 + 1000);
  });

  test("never schedules a negative or zero delay", () => {
    const now = Date.parse("2026-12-11T05:00:05Z");
    expect(msUntilRotation("2026-12-11T05:00:00.000Z", now)).toBeGreaterThan(0);
  });
});
