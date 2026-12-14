import { describe, expect, test } from "bun:test";
import {
  newPaymentReference,
  parsePaymentReference,
  paymentReference,
  PaymentReferenceError,
} from "./reference.ts";

const TENANT = "11111111-2222-4333-8444-555555555555";

describe("payment reference", () => {
  test("round-trips the coproperty id", () => {
    const ref = paymentReference(TENANT, "demo0001");
    expect(ref).toBe(`GPH-${TENANT}-DEMO0001`);
    expect(parsePaymentReference(ref)).toEqual({ copropertyId: TENANT });
  });

  test("a fresh reference is unique and parseable", () => {
    const a = newPaymentReference(TENANT);
    const b = newPaymentReference(TENANT);
    expect(a).not.toBe(b);
    expect(parsePaymentReference(a)).toEqual({ copropertyId: TENANT });
  });

  test("rejects a bad tenant or token and returns null for an unknown format", () => {
    expect(() => paymentReference("not-a-uuid", "DEMO0001")).toThrow(PaymentReferenceError);
    expect(() => paymentReference(TENANT, "short")).toThrow(PaymentReferenceError);
    expect(parsePaymentReference("DEMO-CUOTA-2026-11-101-1")).toBeNull();
    expect(parsePaymentReference(`GPH-${TENANT}-TOOLONG99`)).toBeNull();
    expect(parsePaymentReference("")).toBeNull();
  });
});
