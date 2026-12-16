import { describe, expect, test } from "bun:test";
import { isLegalGateOpen, isSiteIndexable } from "./legal-gate.ts";

describe("G-LEGAL-MKT build gate (#322, RF-035)", () => {
  test("the gate is open only for an explicit true", () => {
    expect(isLegalGateOpen("true")).toBe(true);
    expect(isLegalGateOpen(" true ")).toBe(true);
    expect(isLegalGateOpen("TRUE")).toBe(true);
    expect(isLegalGateOpen("false")).toBe(false);
    expect(isLegalGateOpen("")).toBe(false);
    expect(isLegalGateOpen(undefined)).toBe(false);
    expect(isLegalGateOpen(null)).toBe(false);
    expect(isLegalGateOpen("1")).toBe(false);
    expect(isLegalGateOpen("yes")).toBe(false);
  });

  test("indexing requires production, the gate open, and no page opt-out", () => {
    expect(isSiteIndexable({ environment: "production", legalGate: "true" })).toBe(true);
    expect(isSiteIndexable({ environment: "production", legalGate: "true", noindex: true })).toBe(false);
    expect(isSiteIndexable({ environment: "production", legalGate: "false" })).toBe(false);
    expect(isSiteIndexable({ environment: "production" })).toBe(false);
    expect(isSiteIndexable({ environment: "development", legalGate: "true" })).toBe(false);
    expect(isSiteIndexable({ legalGate: "true" })).toBe(false);
  });
});
