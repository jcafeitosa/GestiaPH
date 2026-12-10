import { describe, expect, test } from "bun:test";
import { maskEmail, maskName } from "./mask.ts";

describe("maskEmail", () => {
  test("keeps the first letter and the domain only", () => {
    expect(maskEmail("juan.perez@example.com")).toBe("j***@example.com");
  });

  test("never returns the local part in clear", () => {
    expect(maskEmail("ana@x.co")).not.toContain("ana");
  });

  test("returns a fully masked value when there is no domain", () => {
    expect(maskEmail("no-at-sign")).toBe("***");
  });
});

describe("maskName", () => {
  test("keeps the initial of each word", () => {
    expect(maskName("Juan Pérez Gómez")).toBe("J*** P*** G***");
  });

  test("collapses extra whitespace", () => {
    expect(maskName("  Ana   López ")).toBe("A*** L***");
  });

  test("returns a fully masked value for an empty name", () => {
    expect(maskName("   ")).toBe("***");
  });
});
