import { describe, expect, test } from "bun:test";
import { generateSignOtp, hashSignOtp, SIGN_OTP_POLICY, signOtpMatches } from "./otp.ts";

const SECRET = "unit-test-pepper";
const IDENTITY = { copropertyId: "co-1", envelopeId: "env-1", signerId: "person-1" };

describe("M36 OTP (RN-6)", () => {
  test("the generated code is six digits and the policy is a positive TTL with attempts", () => {
    for (let i = 0; i < 20; i++) expect(generateSignOtp()).toMatch(/^\d{6}$/);
    expect(SIGN_OTP_POLICY.ttlSeconds).toBeGreaterThan(0);
    expect(SIGN_OTP_POLICY.maxAttempts).toBeGreaterThan(0);
  });

  test("the hash is 64 lowercase hex and depends on the code", () => {
    const a = hashSignOtp(SECRET, { ...IDENTITY, code: "123456" });
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSignOtp(SECRET, { ...IDENTITY, code: "123457" })).not.toBe(a);
  });

  test("the hash is bound to the coproperty, envelope and signer (no cross-target replay)", () => {
    const base = hashSignOtp(SECRET, { ...IDENTITY, code: "123456" });
    expect(hashSignOtp(SECRET, { ...IDENTITY, copropertyId: "co-2", code: "123456" })).not.toBe(base);
    expect(hashSignOtp(SECRET, { ...IDENTITY, envelopeId: "env-2", code: "123456" })).not.toBe(base);
    expect(hashSignOtp(SECRET, { ...IDENTITY, signerId: "person-2", code: "123456" })).not.toBe(base);
  });

  test("the secret keys the hash: another secret never matches", () => {
    const stored = hashSignOtp(SECRET, { ...IDENTITY, code: "123456" });
    const other = hashSignOtp("another-secret", { ...IDENTITY, code: "123456" });
    expect(signOtpMatches(stored, other)).toBe(false);
    expect(signOtpMatches(stored, stored)).toBe(true);
  });

  test("malformed hashes never match (constant-time compare needs equal lengths)", () => {
    expect(signOtpMatches("", "")).toBe(false);
    expect(signOtpMatches("abcd", "abcd")).toBe(false);
    expect(signOtpMatches("a".repeat(64), "a".repeat(64))).toBe(true);
  });
});
