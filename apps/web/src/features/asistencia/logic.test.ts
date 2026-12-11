import { describe, expect, test } from "bun:test";
import { latestEntry, nextKindAfter } from "./logic.ts";

const at = (kind: "entry" | "exit", occurred_at: string) => ({ kind, occurred_at });

describe("nextKindAfter", () => {
  test("starts with an entry when nothing is recorded", () => {
    expect(nextKindAfter([])).toBe("entry");
  });

  test("an open entry must be closed by an exit", () => {
    expect(nextKindAfter([at("entry", "2026-12-11T13:00:00Z")])).toBe("exit");
  });

  test("after an exit the next registration is an entry again", () => {
    const entries = [at("entry", "2026-12-11T13:00:00Z"), at("exit", "2026-12-11T21:00:00Z")];
    expect(nextKindAfter(entries)).toBe("entry");
  });

  test("uses server time, not the order of the list", () => {
    const entries = [at("exit", "2026-12-11T21:00:00Z"), at("entry", "2026-12-11T13:00:00Z")];
    expect(nextKindAfter(entries)).toBe("entry");
  });
});

describe("latestEntry", () => {
  test("returns null for an empty list", () => {
    expect(latestEntry([])).toBeNull();
  });
});
