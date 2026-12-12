import { describe, expect, test } from "bun:test";
import { safeNext } from "./safe-next.ts";

describe("safeNext (open-redirect guard after sign-in)", () => {
  test("keeps same-origin paths with query and hash", () => {
    expect(safeNext("/dashboard?tab=1#x")).toBe("/dashboard?tab=1#x");
  });

  test("falls back to / for missing or relative values", () => {
    expect(safeNext(null)).toBe("/");
    expect(safeNext("")).toBe("/");
    expect(safeNext("dashboard")).toBe("/");
  });

  test("refuses absolute and protocol-relative targets", () => {
    expect(safeNext("https://evil.example/")).toBe("/");
    expect(safeNext("//evil.example/")).toBe("/");
    expect(safeNext("javascript:alert(1)")).toBe("/");
  });

  test("refuses browser-normalised escapes (backslash, tab, newline)", () => {
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext("/\t/evil.example")).toBe("/");
    expect(safeNext("/\n/evil.example")).toBe("/");
  });
});
