import { describe, expect, test } from "bun:test";
import { loginPathFor, safeNext } from "./safe-next.ts";

describe("loginPathFor (sign-in URL carrying the deep link)", () => {
  test("carries the current path, query and hash as next", () => {
    const deepLink = "/admin/pqrs/123?tab=programada#detalle";
    expect(loginPathFor(deepLink)).toBe(`/entrar?next=${encodeURIComponent(deepLink)}`);
  });

  test("falls back to plain /entrar at the root or for unsafe targets", () => {
    expect(loginPathFor("/")).toBe("/entrar");
    expect(loginPathFor("")).toBe("/entrar");
    expect(loginPathFor("https://evil.example/admin")).toBe("/entrar");
    expect(loginPathFor("//evil.example/admin")).toBe("/entrar");
  });

  test("never points next back at an auth-entry page (login loop)", () => {
    expect(loginPathFor("/entrar?next=%2Fadmin")).toBe("/entrar");
    expect(loginPathFor("/registro?next=%2Fadmin")).toBe("/entrar");
    expect(loginPathFor("/mfa?next=%2Fadmin")).toBe("/entrar");
    expect(loginPathFor("/cadastro")).toBe("/entrar");
  });
});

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
