import { describe, expect, test } from "bun:test";
import { parsePostInput, parsePostPatch } from "./posts-validate.ts";

const ok = { kind: "news", title: "Corte de agua", body: "Mañana de 8:00 a 12:00." };

describe("M69 post input", () => {
  test("accepts a minimal post and applies defaults", () => {
    expect(parsePostInput(ok)).toMatchObject({ kind: "news", audience: "all", pinned: false, publish: false, expiresAt: null });
  });
  test("rejects unknown kind, empty title, oversize body and bad audience", () => {
    expect(parsePostInput({ ...ok, kind: "ad" })).toBeNull();
    expect(parsePostInput({ ...ok, title: "   " })).toBeNull();
    expect(parsePostInput({ ...ok, body: "x".repeat(20001) })).toBeNull();
    expect(parsePostInput({ ...ok, audience: "everyone" })).toBeNull();
    expect(parsePostInput({ ...ok, pinned: "yes" })).toBeNull();
  });
  test("parses expiresAt and rejects a bad date", () => {
    expect(parsePostInput({ ...ok, expiresAt: "2027-01-01T00:00:00Z" })?.expiresAt).toBeInstanceOf(Date);
    expect(parsePostInput({ ...ok, expiresAt: "nope" })).toBeNull();
    expect(parsePostInput({ ...ok, expiresAt: null })?.expiresAt).toBeNull();
  });
});

describe("M69 post patch", () => {
  test("needs at least one valid field", () => {
    expect(parsePostPatch({})).toBeNull();
    expect(parsePostPatch({ status: "gone" })).toBeNull();
    expect(parsePostPatch({ status: "archived" })).toEqual({ status: "archived" });
    expect(parsePostPatch({ pinned: true, title: " Hola " })).toEqual({ pinned: true, title: "Hola" });
  });
});
