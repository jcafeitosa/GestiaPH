// M61 follow-up: proposal transitions and amount guard (pure logic, no database).
import { describe, expect, test } from "bun:test";
import { checkProposalTransition, parseAmount } from "./sales-proposals.ts";

describe("M61 proposal status moves (RN-P2)", () => {
  test("draft can only go to sent", () => {
    expect(checkProposalTransition("draft", "sent")).toBeNull();
    expect(checkProposalTransition("draft", "accepted")?.status).toBe(409);
    expect(checkProposalTransition("draft", "rejected")?.status).toBe(409);
  });
  test("sent can be accepted or rejected, and nothing leaves a terminal state", () => {
    expect(checkProposalTransition("sent", "accepted")).toBeNull();
    expect(checkProposalTransition("sent", "rejected")).toBeNull();
    expect(checkProposalTransition("accepted", "sent")?.status).toBe(409);
    expect(checkProposalTransition("rejected", "draft")?.status).toBe(409);
  });
});

describe("M61 proposal amount guard", () => {
  test("null and whole non-negative cents pass", () => {
    expect(parseAmount(undefined)).toBeNull();
    expect(parseAmount(null)).toBeNull();
    expect(parseAmount(0)).toBe(0);
    expect(parseAmount(12345)).toBe(12345);
  });
  test("fractions, negatives, strings and oversize values are 422", () => {
    for (const bad of [1.5, -1, "100", 2_000_000_000_000]) {
      const out = parseAmount(bad);
      expect(out).toBeInstanceOf(Response);
      expect((out as Response).status).toBe(422);
    }
  });
});
