import { describe, expect, test } from "bun:test";
import { TITULAR_KINDS, titularKindSchema } from "./payments.ts";

describe("Wompi titular kind (M9 D-2)", () => {
  test("the vocabulary is exactly the copropiedad NIT and the administradora option", () => {
    expect([...TITULAR_KINDS]).toEqual(["coproperty", "management_company"]);
  });

  test("accepts the two titular kinds", () => {
    expect(titularKindSchema.parse("coproperty")).toBe("coproperty");
    expect(titularKindSchema.parse("management_company")).toBe("management_company");
  });

  test("rejects GestiaPH as titular: the platform never holds funds (D-2 option c)", () => {
    expect(titularKindSchema.safeParse("platform").success).toBe(false);
    expect(titularKindSchema.safeParse("gestiaph").success).toBe(false);
  });

  test("rejects unknown and empty values", () => {
    expect(titularKindSchema.safeParse("").success).toBe(false);
    expect(titularKindSchema.safeParse(null).success).toBe(false);
  });
});
