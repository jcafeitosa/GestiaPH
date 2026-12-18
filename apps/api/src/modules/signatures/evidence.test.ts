import { describe, expect, test } from "bun:test";
import { sealedPdfSha256 } from "./evidence.ts";

const ORIGINAL = "a".repeat(64);
const SIG = {
  otpHash: "b".repeat(64),
  ipHash: "c".repeat(64),
  userAgentHash: "d".repeat(64),
  signedAt: new Date("2026-12-14T12:00:00.000Z"),
};
const OTHER = {
  otpHash: "e".repeat(64),
  ipHash: "f".repeat(64),
  userAgentHash: "0".repeat(64),
  signedAt: new Date("2026-12-14T12:01:00.000Z"),
};

describe("M36 evidence seal (RN-11)", () => {
  test("the seal is a stable SHA-256 hex of the same evidence", () => {
    const a = sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: ORIGINAL, signatures: [SIG] });
    const b = sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: ORIGINAL, signatures: [{ ...SIG }] });
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(b).toBe(a);
  });

  test("the seal does not depend on the input array order", () => {
    const forward = sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: ORIGINAL, signatures: [SIG, OTHER] });
    const backward = sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: ORIGINAL, signatures: [OTHER, SIG] });
    expect(forward).toBe(backward);
  });

  test("any changed fact changes the seal (tamper-evident)", () => {
    const base = sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: ORIGINAL, signatures: [SIG] });
    expect(sealedPdfSha256({ envelopeId: "env-2", originalPdfSha256: ORIGINAL, signatures: [SIG] })).not.toBe(base);
    expect(sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: "1".repeat(64), signatures: [SIG] })).not.toBe(base);
    expect(sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: ORIGINAL, signatures: [{ ...SIG, otpHash: "2".repeat(64) }] })).not.toBe(base);
    expect(sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: ORIGINAL, signatures: [{ ...SIG, ipHash: "3".repeat(64) }] })).not.toBe(base);
    expect(sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: ORIGINAL, signatures: [{ ...SIG, userAgentHash: "4".repeat(64) }] })).not.toBe(base);
    expect(sealedPdfSha256({ envelopeId: "env-1", originalPdfSha256: ORIGINAL, signatures: [{ ...SIG, signedAt: new Date(0) }] })).not.toBe(base);
  });
});
