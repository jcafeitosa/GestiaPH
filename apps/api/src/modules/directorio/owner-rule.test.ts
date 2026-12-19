// M1 RN-4 (T-M1-RN4-1, T-M1-RN4-2): copropietario is the titular; residente is an occupant and never counts as titular.
// Pure rule, no database: the import path asks it before any write.
import { describe, expect, test } from "bun:test";
import { isOwnerConflict, OWNER_CONFLICT_REASON, ownerKey } from "./owner-rule.ts";

const ownerA = { documentType: "CC", documentNumber: "1" };
const ownerB = { documentType: "CC", documentNumber: "2" };

describe("M1 RN-4: one active copropietario per unit (pure rule)", () => {
  // Only active copropietarios enter this map (residentes never do): unit code -> owner key.
  const activeOwners = new Map([["101", ownerKey(ownerA)]]);

  test("T-M1-RN4-1: a line with only a residente never conflicts with the active owner", () => {
    expect(isOwnerConflict("101", undefined, activeOwners)).toBe(false);
    expect(isOwnerConflict("101", null, activeOwners)).toBe(false);
  });

  test("T-M1-RN4-2: a second active copropietario on a unit that already has one is a conflict", () => {
    expect(isOwnerConflict("101", ownerB, activeOwners)).toBe(true);
  });

  test("the same copropietario again is not a conflict (idempotent re-import)", () => {
    expect(isOwnerConflict("101", ownerA, activeOwners)).toBe(false);
  });

  test("a unit with no active copropietario accepts one", () => {
    expect(isOwnerConflict("102", ownerB, activeOwners)).toBe(false);
  });

  test("the refusal reason names the rule in domain terms", () => {
    expect(OWNER_CONFLICT_REASON).toContain("copropietario");
    expect(OWNER_CONFLICT_REASON).toContain("RN-4");
  });
});
