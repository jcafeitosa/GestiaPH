import { describe, expect, test } from "bun:test";
import { canTransitionPqrs, isPqrsStatus } from "./pqrs-status.ts";

describe("PQRS status transitions", () => {
  test.each([
    ["open", "in_progress"],
    ["open", "closed"],
    ["in_progress", "closed"],
  ] as const)("%s -> %s is allowed", (from, to) => {
    expect(canTransitionPqrs(from, to)).toBe(true);
  });

  test.each([
    ["closed", "open"],
    ["closed", "in_progress"],
    ["in_progress", "open"],
    ["open", "open"],
    ["in_progress", "in_progress"],
    ["closed", "closed"],
  ] as const)("%s -> %s is rejected", (from, to) => {
    expect(canTransitionPqrs(from, to)).toBe(false);
  });

  test("isPqrsStatus accepts only the three stored states", () => {
    expect(isPqrsStatus("open")).toBe(true);
    expect(isPqrsStatus("in_progress")).toBe(true);
    expect(isPqrsStatus("closed")).toBe(true);
    expect(isPqrsStatus("archived")).toBe(false);
    expect(isPqrsStatus(1)).toBe(false);
    expect(isPqrsStatus(undefined)).toBe(false);
  });
});
