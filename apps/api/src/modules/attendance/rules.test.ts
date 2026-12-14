import { describe, expect, test } from "bun:test";
import {
  checkDeviceClock,
  checkRequestedKind,
  MAX_DEVICE_SKEW_MS,
  isHumanEmployment,
  nextKindFor,
  parseEmployment,
  requireHumanEmployment,
} from "./rules.ts";

describe("M39 capacidade 1: pure time-entry rules", () => {
  test("RN-17: only a direct (human) employment may mark; an agent is refused", () => {
    expect(requireHumanEmployment("direct")).toEqual({ ok: true });
    expect(requireHumanEmployment("agent")).toEqual({ ok: false, error: { error: "human_only_action" } });
    expect(requireHumanEmployment("management_company")).toEqual({ ok: false, error: { error: "human_only_action" } });
  });

  test("RN-1: a device clock within 5 minutes passes; beyond it is clock_skew_exceeded", () => {
    const server = new Date("2026-12-11T13:00:00Z");
    expect(checkDeviceClock(new Date(server.getTime() + MAX_DEVICE_SKEW_MS), server)).toEqual({ ok: true });
    expect(checkDeviceClock(new Date(server.getTime() - MAX_DEVICE_SKEW_MS - 1), server)).toEqual({
      ok: false,
      error: { error: "clock_skew_exceeded" },
    });
  });

  test("entries alternate: nothing or an exit makes the next an entry; an entry makes it an exit", () => {
    expect(nextKindFor(null)).toEqual({ ok: true, value: "entry" });
    expect(nextKindFor("exit")).toEqual({ ok: true, value: "entry" });
    expect(nextKindFor("entry")).toEqual({ ok: true, value: "exit" });
  });

  test("a requested kind that breaks the alternation is refused", () => {
    expect(checkRequestedKind("entry", "entry")).toEqual({ ok: false, error: { error: "entry_already_open" } });
    expect(checkRequestedKind("exit", null)).toEqual({ ok: false, error: { error: "exit_without_entry" } });
    expect(checkRequestedKind("exit", "exit")).toEqual({ ok: false, error: { error: "exit_without_entry" } });
    expect(checkRequestedKind("entry", "exit")).toEqual({ ok: true });
    expect(checkRequestedKind("exit", "entry")).toEqual({ ok: true });
  });
});

describe("RN-17 employment semantics (#554): a domain value, not a bare literal", () => {
  test("parseEmployment derives isHuman from the kind; only direct is human", () => {
    expect(parseEmployment("direct")).toEqual({ kind: "direct", isHuman: true });
    expect(parseEmployment("agent")).toEqual({ kind: "agent", isHuman: false });
    expect(parseEmployment("management_company")).toEqual({ kind: "management_company", isHuman: false });
  });

  test("parseEmployment fails closed on unknown or malformed values", () => {
    expect(parseEmployment("contractor")).toBeNull();
    expect(parseEmployment("")).toBeNull();
    expect(parseEmployment(null)).toBeNull();
    expect(parseEmployment(undefined)).toBeNull();
    expect(parseEmployment(42)).toBeNull();
    expect(parseEmployment({})).toBeNull();
    expect(parseEmployment({ kind: 42 })).toBeNull();
  });

  test("a forged isHuman flag never overrides the kind", () => {
    expect(parseEmployment({ kind: "agent", isHuman: true })).toEqual({ kind: "agent", isHuman: false });
    expect(isHumanEmployment({ kind: "agent", isHuman: true })).toBe(false);
    expect(requireHumanEmployment({ kind: "direct", isHuman: false })).toEqual({ ok: true });
  });

  test("isHumanEmployment accepts the domain value and the raw column text alike", () => {
    expect(isHumanEmployment("direct")).toBe(true);
    expect(isHumanEmployment("agent")).toBe(false);
    expect(isHumanEmployment(null)).toBe(false);
    expect(isHumanEmployment(undefined)).toBe(false);
  });
});
