import { describe, expect, test } from "bun:test";
import { approvalsListSchema } from "@gestiaph/contracts/governance";
import { canOfferVote } from "./vote-affordance.ts";

describe("M36 vote affordance", () => {
  test("offers a pending vote to a consejero allowed by the effective policy", () => {
    expect(canOfferVote("pending", true)).toBe(true);
  });

  test("does not offer a pending vote to a secretario_consejo reader-only role", () => {
    expect(canOfferVote("pending", false)).toBe(false);
  });

  test("does not offer a vote when no active profile capability is available", () => {
    expect(canOfferVote("pending", undefined)).toBe(false);
  });

  test("does not offer a vote for a closed approval, even to an eligible voter", () => {
    expect(canOfferVote("approved", true)).toBe(false);
  });
  test("keeps voting hidden when an older API omits the capability", () => {
    const response = approvalsListSchema.parse({ items: [] });

    expect(canOfferVote("pending", response.can_vote)).toBe(false);
  });
});
