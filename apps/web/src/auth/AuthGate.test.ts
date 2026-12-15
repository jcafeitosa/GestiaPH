import { describe, expect, test } from "bun:test";
import { isBlockedMembership } from "./AuthGate.tsx";

// RF-114 (#386) + RF-117 (#389): the picker never offers a coproperty whose platform account is
// suspended/closing/closed, and an active or account-less membership stays selectable.
describe("membership account block", () => {
  test("suspended, closing and closed accounts are blocked", () => {
    expect(isBlockedMembership({ account_status: "suspended" })).toBe(true);
    expect(isBlockedMembership({ account_status: "closing" })).toBe(true);
    expect(isBlockedMembership({ account_status: "closed" })).toBe(true);
  });

  test("active, provisioning and absent account statuses are not blocked", () => {
    expect(isBlockedMembership({ account_status: "active" })).toBe(false);
    expect(isBlockedMembership({ account_status: "provisioning" })).toBe(false);
    expect(isBlockedMembership({})).toBe(false);
  });
});
