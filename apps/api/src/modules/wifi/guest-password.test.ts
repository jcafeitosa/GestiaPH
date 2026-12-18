// M70 §5.2: senha diária do convidado. Determinística, rotação à meia-noite local, isolada por copropiedad.
import { describe, expect, test } from "bun:test";
import {
  deriveGuestPassword,
  guestPasswordWindow,
  localDateKey,
  nextLocalMidnight,
  lastLocalMidnight,
  verifyGuestPassword,
} from "./guest-password.ts";
import { currentGuestPassword } from "./guest-service.ts";

const MASTER = "test-master-key-0000000000000000000000000000";
const COPRO_A = "11111111-1111-4111-8111-111111111111";
const COPRO_B = "22222222-2222-4222-8222-222222222222";
const BOGOTA = "America/Bogota";

describe("guest password derivation", () => {
  test("is deterministic for the same key, copropiedad and date", () => {
    const a = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    const b = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    expect(a).toBe(b);
    // RF-180: 12 chars over the 31-char alphabet is ~59 bits (was 8 chars, ~39 bits).
    expect(a).toMatch(/^[A-HJ-KM-NP-Z2-9]{12}$/);
  });

  test("changes from one day to the next", () => {
    const d1 = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    const d2 = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-11" });
    expect(d1).not.toBe(d2);
  });

  test("differs between copropiedades on the same date", () => {
    const a = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    const b = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_B, dateKey: "2026-12-10" });
    expect(a).not.toBe(b);
  });

  test("changes when the master key changes", () => {
    const a = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    const b = deriveGuestPassword({ masterKey: "another-master-key-00000000000000000000", copropertyId: COPRO_A, dateKey: "2026-12-10" });
    expect(a).not.toBe(b);
  });
});

describe("local midnight rotation (America/Bogota)", () => {
  test("local date flips at 00:00 Bogota, which is 05:00 UTC", () => {
    expect(localDateKey(new Date("2026-12-10T04:59:59Z"), BOGOTA)).toBe("2026-12-09");
    expect(localDateKey(new Date("2026-12-10T05:00:00Z"), BOGOTA)).toBe("2026-12-10");
  });

  test("next and last local midnight are exact", () => {
    expect(nextLocalMidnight(new Date("2026-12-10T12:00:00Z"), BOGOTA).toISOString()).toBe("2026-12-11T05:00:00.000Z");
    expect(lastLocalMidnight(new Date("2026-12-10T12:00:00Z"), BOGOTA).toISOString()).toBe("2026-12-10T05:00:00.000Z");
  });

  test("window carries the new password and validUntil at local midnight", () => {
    const w = guestPasswordWindow({ masterKey: MASTER, copropertyId: COPRO_A, now: new Date("2026-12-10T12:00:00Z") });
    expect(w.dateKey).toBe("2026-12-10");
    expect(w.validUntil).toBe("2026-12-11T05:00:00.000Z");
    expect(w.previousPassword).toBeNull();
  });

  test("key version separates derivations; version 0 is the pre-versioning legacy format", () => {
    const v1 = deriveGuestPassword({ masterKey: MASTER, keyVersion: 1, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    const v2 = deriveGuestPassword({ masterKey: MASTER, keyVersion: 2, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    expect(v1).not.toBe(v2);
    // Default version is 1.
    expect(deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-10" })).toBe(v1);
    const legacy = deriveGuestPassword({ masterKey: MASTER, keyVersion: 0, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    expect(legacy).not.toBe(v1);
    expect(legacy).toMatch(/^[A-HJ-KM-NP-Z2-9]{12}$/);
  });

  test("previous password is accepted only in the 5 minute grace after midnight", () => {
    const yesterday = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-09" });
    const inside = guestPasswordWindow({ masterKey: MASTER, copropertyId: COPRO_A, now: new Date("2026-12-10T05:02:00Z") });
    const after = guestPasswordWindow({ masterKey: MASTER, copropertyId: COPRO_A, now: new Date("2026-12-10T05:07:00Z") });
    expect(inside.previousPassword).toBe(yesterday);
    expect(after.previousPassword).toBeNull();
  });
});

describe("guest password verification and rotation (RF-180)", () => {
  const NOW = new Date("2026-12-10T12:00:00Z"); // 07:00 Bogota
  const GRACE = new Date("2026-12-10T05:02:00Z"); // 00:02 Bogota, inside grace
  const base = { masterKey: MASTER, copropertyId: COPRO_A, timeZone: BOGOTA };

  test("accepts today's password under the current key and rejects everything else", () => {
    const w = guestPasswordWindow({ ...base, now: NOW });
    expect(verifyGuestPassword({ ...base, now: NOW, password: w.password })).toBe(true);
    expect(verifyGuestPassword({ ...base, now: NOW, password: "WRONGPASS123" })).toBe(false);
    const yesterday = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-09" });
    expect(verifyGuestPassword({ ...base, now: NOW, password: yesterday })).toBe(false);
    expect(verifyGuestPassword({ ...base, copropertyId: COPRO_B, now: NOW, password: w.password })).toBe(false);
  });

  test("yesterday's password verifies only inside the midnight grace", () => {
    const yesterday = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-09" });
    expect(verifyGuestPassword({ ...base, now: GRACE, password: yesterday })).toBe(true);
    expect(verifyGuestPassword({ ...base, now: new Date("2026-12-10T05:07:00Z"), password: yesterday })).toBe(false);
  });

  test("a configured previous key keeps verifying during rotation, its yesterday only in grace", () => {
    const PREV = "previous-master-key-00000000000000000000000";
    const prevToday = deriveGuestPassword({ masterKey: PREV, keyVersion: 1, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    const rotated = { ...base, previousMasterKey: PREV, previousKeyVersion: 1 };
    expect(verifyGuestPassword({ ...rotated, now: NOW, password: prevToday })).toBe(true);
    const w = guestPasswordWindow({ ...rotated, now: NOW });
    expect(w.previousKeyPassword).toBe(prevToday);
    expect(w.previousKeyVersion).toBe(1);
    const prevYesterday = deriveGuestPassword({ masterKey: PREV, keyVersion: 1, copropertyId: COPRO_A, dateKey: "2026-12-09" });
    expect(verifyGuestPassword({ ...rotated, now: GRACE, password: prevYesterday })).toBe(true);
    expect(verifyGuestPassword({ ...rotated, now: NOW, password: prevYesterday })).toBe(false);
    // Without the previous key configured, its password is refused.
    expect(verifyGuestPassword({ ...base, now: NOW, password: prevToday })).toBe(false);
  });

  test("legacy version 0 previous key reproduces pre-versioning passwords during migration", () => {
    const legacyToday = deriveGuestPassword({ masterKey: MASTER, keyVersion: 0, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    expect(
      verifyGuestPassword({ ...base, previousMasterKey: MASTER, previousKeyVersion: 0, now: NOW, password: legacyToday }),
    ).toBe(true);
  });

  test("a master key shorter than 32 chars never verifies and the widget view is unavailable", () => {
    const short = "short-key";
    const pw = deriveGuestPassword({ masterKey: short, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    expect(verifyGuestPassword({ masterKey: short, copropertyId: COPRO_A, now: NOW, password: pw })).toBe(false);
    expect(currentGuestPassword({ masterKey: short, copropertyId: COPRO_A, now: NOW })).toBeNull();
    expect(currentGuestPassword({ masterKey: null, copropertyId: COPRO_A, now: NOW })).toBeNull();
  });
});
