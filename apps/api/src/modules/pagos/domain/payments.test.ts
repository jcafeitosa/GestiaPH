import { describe, expect, test } from "bun:test";
import {
  amountFromCharges,
  makeReference,
  mapWompiStatus,
  parseWompiEnv,
  PaymentRuleError,
  planTransition,
  producesSettlement,
  webhookDedupeKey,
} from "./payments.ts";

describe("mapWompiStatus (RN-2)", () => {
  test("maps raw uppercase to internal lowercase", () => {
    expect(mapWompiStatus("APPROVED")).toBe("approved");
    expect(mapWompiStatus("DECLINED")).toBe("declined");
    expect(mapWompiStatus("VOIDED")).toBe("voided");
    expect(mapWompiStatus("ERROR")).toBe("error");
    expect(mapWompiStatus("PENDING")).toBe("pending");
  });

  test("unknown or wrongly cased values fail closed", () => {
    expect(() => mapWompiStatus("approved")).toThrow(PaymentRuleError);
    expect(() => mapWompiStatus("WHATEVER")).toThrow(PaymentRuleError);
  });
});

describe("planTransition", () => {
  test("repeating the same status is a no-op (webhook retry)", () => {
    expect(planTransition("approved", "approved")).toBe("noop");
    expect(planTransition("pending", "pending")).toBe("noop");
  });

  test("pending resolves to any final status", () => {
    for (const to of ["approved", "declined", "voided", "error"] as const) {
      expect(planTransition("pending", to)).toBe("apply");
    }
  });

  test("an approved payment can be voided but never declined", () => {
    expect(planTransition("approved", "voided")).toBe("apply");
    expect(() => planTransition("approved", "declined")).toThrow(PaymentRuleError);
  });

  test("a late DECLINED or ERROR cannot overwrite a final state", () => {
    expect(() => planTransition("declined", "approved")).toThrow(PaymentRuleError);
    expect(() => planTransition("voided", "pending")).toThrow(PaymentRuleError);
    expect(() => planTransition("error", "approved")).toThrow(PaymentRuleError);
  });
});

describe("producesSettlement (RN-6)", () => {
  test("only approved produces a settlement", () => {
    expect(producesSettlement("approved")).toBe(true);
    for (const s of ["pending", "declined", "voided", "error"] as const) {
      expect(producesSettlement(s)).toBe(false);
    }
  });
});

describe("webhookDedupeKey (RN-5, D-5)", () => {
  const base = { event: "transaction.updated", transactionId: "tx-1", status: "APPROVED", timestamp: 1798000000 };

  test("is stable for the same delivery and differs by status or timestamp", () => {
    expect(webhookDedupeKey(base)).toBe(webhookDedupeKey({ ...base }));
    expect(webhookDedupeKey(base)).not.toBe(webhookDedupeKey({ ...base, status: "VOIDED" }));
    expect(webhookDedupeKey(base)).not.toBe(webhookDedupeKey({ ...base, timestamp: 1798000001 }));
  });

  test("rejects empty parts and the separator inside a part", () => {
    expect(() => webhookDedupeKey({ ...base, transactionId: " " })).toThrow(PaymentRuleError);
    expect(() => webhookDedupeKey({ ...base, event: "a|b" })).toThrow(PaymentRuleError);
  });
});

describe("parseWompiEnv (RN-7, D-3)", () => {
  test("accepts only sandbox or production", () => {
    expect(parseWompiEnv("sandbox")).toBe("sandbox");
    expect(parseWompiEnv("production")).toBe("production");
  });

  test("missing or unknown values are an error, not a silent sandbox", () => {
    expect(() => parseWompiEnv(undefined)).toThrow(PaymentRuleError);
    expect(() => parseWompiEnv("")).toThrow(PaymentRuleError);
    expect(() => parseWompiEnv("prod")).toThrow(PaymentRuleError);
  });
});

describe("amountFromCharges (RN-1)", () => {
  const charges = [
    { id: "a", unitId: "u1", outstanding: 300_000n },
    { id: "b", unitId: "u1", outstanding: 150_000n },
  ];

  test("sums the outstanding of the selected charges", () => {
    expect(amountFromCharges("u1", charges)).toBe(450_000n);
  });

  test("rejects charges from another unit (US-1: only own charges)", () => {
    expect(() => amountFromCharges("u2", charges)).toThrow(PaymentRuleError);
  });

  test("rejects empty, duplicate, zero and non-bigint charges", () => {
    expect(() => amountFromCharges("u1", [])).toThrow(PaymentRuleError);
    const same = { id: "a", unitId: "u1", outstanding: 1n };
    expect(() => amountFromCharges("u1", [same, same])).toThrow(PaymentRuleError);
    expect(() => amountFromCharges("u1", [{ id: "z", unitId: "u1", outstanding: 0n }])).toThrow(
      PaymentRuleError,
    );
    const bad = [{ id: "n", unitId: "u1", outstanding: 10 }];
    expect(() => amountFromCharges("u1", bad as unknown as typeof charges)).toThrow(PaymentRuleError);
  });
});

describe("makeReference (RN-1)", () => {
  test("is derived from the intent uuid and unique per intent", () => {
    const a = makeReference("0b7e2f5a-1c3d-4e8f-9a6b-2d4c6e8f0a1b");
    expect(a).toBe("GPH-0B7E2F5A1C3D4E8F9A6B2D4C6E8F0A1B");
    expect(makeReference("1b7e2f5a-1c3d-4e8f-9a6b-2d4c6e8f0a1b")).not.toBe(a);
  });

  test("rejects non-uuid ids", () => {
    expect(() => makeReference("not-a-uuid")).toThrow(PaymentRuleError);
  });
});
