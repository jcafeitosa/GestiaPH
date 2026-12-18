import { describe, expect, test } from "bun:test";
import { buildTemplatePlan, hasDuplicateSiblingCodes, validateNodeInsert } from "./tree.ts";

describe("spatial tree rules (M67 / ADR-029 S1)", () => {
  test("root accepts torre and rejects piso directly under the copropiedad", () => {
    const base = { parentDepth: 0, code: "T1", name: "Torre 1" };
    expect(validateNodeInsert({ ...base, parentKind: "copropiedad", kind: "torre" })).toEqual({ ok: true, depth: 1 });
    expect(validateNodeInsert({ ...base, parentKind: "copropiedad", kind: "piso" })).toEqual({
      ok: false,
      reason: "kind_not_allowed",
    });
  });

  test("zona is a leaf", () => {
    expect(
      validateNodeInsert({ parentKind: "zona", parentDepth: 3, kind: "zona", code: "Z", name: "Z" }),
    ).toEqual({ ok: false, reason: "kind_not_allowed" });
  });

  test("depth is capped at 6", () => {
    // A child of a depth-6 node would be depth 7: rejected. A child of depth 5 lands exactly on 6: allowed.
    expect(validateNodeInsert({ parentKind: "agrupacion", parentDepth: 6, kind: "zona", code: "Z", name: "Z" })).toEqual({
      ok: false,
      reason: "depth_exceeded",
    });
    expect(validateNodeInsert({ parentKind: "agrupacion", parentDepth: 5, kind: "zona", code: "Z", name: "Z" })).toEqual({
      ok: true,
      depth: 6,
    });
  });

  test("code and name are trimmed and bounded", () => {
    expect(validateNodeInsert({ parentKind: "copropiedad", parentDepth: 0, kind: "torre", code: "   ", name: "x" })).toEqual({
      ok: false,
      reason: "code_invalid",
    });
    expect(
      validateNodeInsert({ parentKind: "copropiedad", parentDepth: 0, kind: "torre", code: "T1", name: "y".repeat(201) }),
    ).toEqual({ ok: false, reason: "name_invalid" });
  });
});

describe("typology templates T1 to T3", () => {
  test("T1 builds one torre with floors as children", () => {
    const plan = buildTemplatePlan("T1", { floors: 3 });
    expect(plan.filter((n) => n.kind === "torre")).toHaveLength(1);
    expect(plan.filter((n) => n.kind === "piso").map((n) => n.code)).toEqual(["1", "2", "3"]);
    expect(hasDuplicateSiblingCodes(plan)).toBe(false);
  });

  test("T2 builds several towers, each with its own floors, and keeps sibling codes unique", () => {
    const plan = buildTemplatePlan("T2", { towers: 3, floors: 2 });
    expect(plan.filter((n) => n.kind === "torre").map((n) => n.code)).toEqual(["T1", "T2", "T3"]);
    expect(plan.filter((n) => n.kind === "piso")).toHaveLength(6);
    expect(hasDuplicateSiblingCodes(plan)).toBe(false);
  });

  test("T3 builds manzanas with letter codes and no duplicates", () => {
    const plan = buildTemplatePlan("T3", { blocks: 28 });
    expect(plan.map((n) => n.code).slice(-3)).toEqual(["Z", "AA", "AB"]);
    expect(plan.every((n) => n.kind === "manzana" && n.depth === 1)).toBe(true);
    expect(hasDuplicateSiblingCodes(plan)).toBe(false);
  });

  test("duplicate sibling codes are detected", () => {
    const plan = buildTemplatePlan("T2", { towers: 2, floors: 1 });
    plan.push({ ...plan[0]!, key: "dup" });
    expect(hasDuplicateSiblingCodes(plan)).toBe(true);
  });
});
