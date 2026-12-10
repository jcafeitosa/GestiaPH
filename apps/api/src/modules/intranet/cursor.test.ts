import { describe, expect, test } from "bun:test";
import { decodeCursor, encodeCursor, parseLimit } from "./cursor.ts";

describe("M69 cursor helpers", () => {
  test("round-trips a tuple", () => {
    const c = encodeCursor([true, "2026-12-10T10:00:00.000Z", "11111111-1111-4111-8111-111111111111"]);
    expect(decodeCursor(c, 3)).toEqual([true, "2026-12-10T10:00:00.000Z", "11111111-1111-4111-8111-111111111111"]);
  });
  test("rejects garbage, wrong arity and oversize", () => {
    expect(decodeCursor("not base64 !!", 2)).toBeNull();
    expect(decodeCursor(encodeCursor(["a"]), 2)).toBeNull();
    expect(decodeCursor("A".repeat(500), 1)).toBeNull();
    expect(decodeCursor(Buffer.from("{\"a\":1}").toString("base64url"), 1)).toBeNull();
  });
  test("parseLimit defaults, bounds and rejects", () => {
    expect(parseLimit(null)).toBe(20);
    expect(parseLimit("50")).toBe(50);
    expect(parseLimit("51")).toBeNull();
    expect(parseLimit("0")).toBeNull();
    expect(parseLimit("abc")).toBeNull();
  });
});
