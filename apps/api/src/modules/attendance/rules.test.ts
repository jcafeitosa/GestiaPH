import { describe, expect, test } from "bun:test";
import {
  checkDeviceClock,
  checkRequestedKind,
  LEY_2101_WEEKLY_CAP_SCHEDULE,
  MAX_DEVICE_SKEW_MS,
  isHumanEmployment,
  nextKindFor,
  parseEmployment,
  requireHumanEmployment,
  weeklyOrdinaryHoursOn,
  weeklyOrdinaryMinutesOn,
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

describe("Ley 2101 weekly ordinary cap by effective date (#418, RF-146)", () => {
  test("the schedule is the explicit legal steps, in order, with no fixed 40 h step", () => {
    expect(LEY_2101_WEEKLY_CAP_SCHEDULE).toEqual([
      { effectiveFrom: "2023-07-15", weeklyHours: 47 },
      { effectiveFrom: "2024-07-15", weeklyHours: 46 },
      { effectiveFrom: "2025-07-15", weeklyHours: 44 },
      { effectiveFrom: "2026-07-15", weeklyHours: 42 },
    ]);
  });

  test("each step applies from its effective date until the next one", () => {
    expect(weeklyOrdinaryHoursOn("2023-07-15")).toBe(47);
    expect(weeklyOrdinaryHoursOn("2024-07-14")).toBe(47);
    expect(weeklyOrdinaryHoursOn("2024-07-15")).toBe(46);
    expect(weeklyOrdinaryHoursOn("2025-07-14")).toBe(46);
    expect(weeklyOrdinaryHoursOn("2025-07-15")).toBe(44);
    expect(weeklyOrdinaryHoursOn("2026-07-14")).toBe(44);
    expect(weeklyOrdinaryHoursOn("2026-07-15")).toBe(42);
    expect(weeklyOrdinaryHoursOn("2026-12-14")).toBe(42);
  });

  test("before the first step, and for malformed dates, no cap is asserted", () => {
    expect(weeklyOrdinaryHoursOn("2023-07-14")).toBeNull();
    expect(weeklyOrdinaryHoursOn("2026-13-01")).toBeNull();
    expect(weeklyOrdinaryHoursOn("14/12/2026")).toBeNull();
    expect(weeklyOrdinaryHoursOn("")).toBeNull();
  });

  test("minutes are hours times 60, or null when no cap applies", () => {
    expect(weeklyOrdinaryMinutesOn("2026-12-14")).toBe(42 * 60);
    expect(weeklyOrdinaryMinutesOn("2023-07-14")).toBeNull();
  });
});
