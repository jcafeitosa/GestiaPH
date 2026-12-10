import { describe, expect, test } from "bun:test";
import {
  PAIRING_ALPHABET,
  PAIRING_CODE_LENGTH,
  PAIRING_CODE_TTL_MS,
  checkPairing,
  generatePairingCode,
  hashPairingCode,
  normalizePairingCode,
} from "./enrollment.ts";

const NOW = new Date("2026-12-10T18:00:00Z");

describe("edge pairing code", () => {
  test("generates a code of the expected length from the allowed alphabet", () => {
    const { code } = generatePairingCode(NOW);
    expect(code.length).toBe(PAIRING_CODE_LENGTH);
    for (const ch of code) expect(PAIRING_ALPHABET).toContain(ch);
  });

  test("expires after the TTL and stores a hash, never the clear code", () => {
    const { code, hash, expiresAt } = generatePairingCode(NOW, () => 0);
    expect(expiresAt.getTime() - NOW.getTime()).toBe(PAIRING_CODE_TTL_MS);
    expect(hash).toBe(hashPairingCode(code));
    expect(hash).not.toContain(code);
  });

  test("normalizes spaces, dashes and look-alike letters before hashing", () => {
    expect(normalizePairingCode(" ab-c o1i ")).toBe("ABC011");
    expect(hashPairingCode("ab-c-0o1i")).toBe(hashPairingCode("ABC0011"));
  });
});

describe("checkPairing", () => {
  const { code, hash, expiresAt } = generatePairingCode(NOW, () => 3);
  const row = { codeHash: hash, expiresAt, pairedAt: null };

  test("accepts the right code inside the TTL", () => {
    expect(checkPairing(code, row, NOW)).toEqual({ ok: true });
  });

  test("refuses a wrong code", () => {
    expect(checkPairing("ZZZZZZZZ", row, NOW)).toEqual({ ok: false, reason: "mismatch" });
  });

  test("refuses an expired code even when it is right", () => {
    const later = new Date(expiresAt.getTime() + 1);
    expect(checkPairing(code, row, later)).toEqual({ ok: false, reason: "expired" });
  });

  test("single use: a row already paired is refused", () => {
    expect(checkPairing(code, { ...row, pairedAt: NOW }, NOW)).toEqual({ ok: false, reason: "already_used" });
  });
});
