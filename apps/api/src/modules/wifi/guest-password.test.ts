// M70 §5.2: senha diária do convidado. Determinística, rotação à meia-noite local, isolada por copropiedad.
import { describe, expect, test } from "bun:test";
import {
  deriveGuestPassword,
  guestPasswordWindow,
  localDateKey,
  nextLocalMidnight,
  lastLocalMidnight,
} from "./guest-password.ts";

const MASTER = "test-master-key-0000000000000000000000000000";
const COPRO_A = "11111111-1111-4111-8111-111111111111";
const COPRO_B = "22222222-2222-4222-8222-222222222222";
const BOGOTA = "America/Bogota";

describe("guest password derivation", () => {
  test("is deterministic for the same key, copropiedad and date", () => {
    const a = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    const b = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-10" });
    expect(a).toBe(b);
    expect(a).toMatch(/^[A-HJ-KM-NP-Z2-9]{8}$/);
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

  test("previous password is accepted only in the 5 minute grace after midnight", () => {
    const yesterday = deriveGuestPassword({ masterKey: MASTER, copropertyId: COPRO_A, dateKey: "2026-12-09" });
    const inside = guestPasswordWindow({ masterKey: MASTER, copropertyId: COPRO_A, now: new Date("2026-12-10T05:02:00Z") });
    const after = guestPasswordWindow({ masterKey: MASTER, copropertyId: COPRO_A, now: new Date("2026-12-10T05:07:00Z") });
    expect(inside.previousPassword).toBe(yesterday);
    expect(after.previousPassword).toBeNull();
  });
});
