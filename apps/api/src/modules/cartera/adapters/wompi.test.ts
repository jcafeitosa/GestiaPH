import { describe, expect, test } from "bun:test";
import { CarteraRuleError } from "../domain/cartera.ts";
import { canApplyWompiTransaction, wompiEffect } from "./wompi.ts";

describe("Wompi adapter (RN-2)", () => {
  test("only APPROVED confirms money", () => {
    expect(wompiEffect("APPROVED")).toBe("apply");
    expect(wompiEffect("DECLINED")).toBe("record_only");
    expect(wompiEffect("VOIDED")).toBe("record_only");
    expect(wompiEffect("ERROR")).toBe("record_only");
    expect(wompiEffect("PENDING")).toBe("wait");
  });

  test("unknown status fails closed", () => {
    expect(() => wompiEffect("SOMETHING" as never)).toThrow(CarteraRuleError);
  });
});

describe("Wompi adapter (RN-1)", () => {
  test("a transaction already applied is never applied again", () => {
    expect(canApplyWompiTransaction("APPROVED", false)).toBe(true);
    expect(canApplyWompiTransaction("APPROVED", true)).toBe(false);
    expect(canApplyWompiTransaction("DECLINED", false)).toBe(false);
  });
});
