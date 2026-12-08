import { describe, expect, test } from "bun:test";
import { wompiCheckoutIntegritySignature } from "./integrity.ts";

describe("wompiCheckoutIntegritySignature", () => {
  test("is deterministic SHA256 hex", () => {
    const a = wompiCheckoutIntegritySignature({
      reference: "gestiaph-unit-42-2026-01",
      amountInCents: 250_000_00,
      currency: "COP",
      integritySecret: "test_integrity_secret",
    });
    const b = wompiCheckoutIntegritySignature({
      reference: "gestiaph-unit-42-2026-01",
      amountInCents: 250_000_00,
      currency: "COP",
      integritySecret: "test_integrity_secret",
    });
    expect(a).toBe(b);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });
});