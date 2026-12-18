import { describe, expect, test } from "bun:test";
import {
  canConsume,
  consume,
  isBillable,
  remaining,
  MeteringError,
  type SaasSubscription,
  type UsageCounter,
} from "./saas-metering.ts";

const counter = (overrides: Partial<UsageCounter> = {}): UsageCounter => ({
  id: "cnt-1",
  copropertyId: "cop-a",
  metric: "addon_events",
  period: "2026-12",
  value: 0n,
  limit: 100n,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  ...overrides,
});

describe("remaining (available headroom)", () => {
  test("limit minus value when limited", () => {
    expect(remaining(counter({ value: 30n, limit: 100n }))).toBe(70n);
  });

  test("unlimited counter (no limit) returns null", () => {
    expect(remaining(counter({ limit: null }))).toBeNull();
  });

  test("never reports negative remaining", () => {
    expect(remaining(counter({ value: 150n, limit: 100n }))).toBe(0n);
  });
});

describe("canConsume", () => {
  test("within limit is consumable", () => {
    expect(canConsume(counter({ value: 90n }), 10n)).toBe(true);
    expect(canConsume(counter({ value: 99n }), 1n)).toBe(true);
  });

  test("exactly at the limit consumes the last unit and nothing remains", () => {
    expect(canConsume(counter({ value: 90n }), 10n)).toBe(true);
    expect(remaining(counter({ value: 100n }))).toBe(0n);
    expect(canConsume(counter({ value: 100n }), 1n)).toBe(false);
  });

  test("exceeding the limit is not consumable", () => {
    expect(canConsume(counter({ value: 95n }), 10n)).toBe(false);
    expect(canConsume(counter({ value: 100n }), 1n)).toBe(false);
    expect(canConsume(counter({ value: 150n }), 1n)).toBe(false);
  });

  test("unlimited counter consumes any positive amount", () => {
    expect(canConsume(counter({ limit: null, value: 999_999n }), 1n)).toBe(true);
  });

  test("rejects zero or negative amounts", () => {
    expect(() => canConsume(counter(), 0n as unknown as bigint)).toThrow(MeteringError);
    expect(() => canConsume(counter(), -1n)).toThrow(MeteringError);
  });
});

describe("consume", () => {
  test("increments the value by the consumed amount", () => {
    const next = consume(counter({ value: 30n }), 20n);
    expect(next.value).toBe(50n);
    expect(next.updatedAt).not.toBe(counter().updatedAt);
  });

  test("exactly filling the limit is allowed", () => {
    const next = consume(counter({ value: 90n }), 10n);
    expect(next.value).toBe(100n);
  });

  test("exceeding the limit is refused and the counter is not mutated", () => {
    const c = counter({ value: 95n });
    expect(() => consume(c, 10n)).toThrow(MeteringError);
    expect(counter({ value: 95n }).value).toBe(95n);
  });

  test("a full counter refuses any further consumption", () => {
    expect(() => consume(counter({ value: 100n }), 1n)).toThrow(MeteringError);
  });

  test("an unlimited counter grows without bound", () => {
    const next = consume(counter({ limit: null, value: 5n }), 1_000_000n);
    expect(next.value).toBe(1_000_005n);
  });

  test("rejects zero or negative amounts", () => {
    expect(() => consume(counter(), 0n as unknown as bigint)).toThrow(MeteringError);
    expect(() => consume(counter(), -1n)).toThrow(MeteringError);
  });
});

describe("isBillable (subscription gating)", () => {
  const base: SaasSubscription = {
    id: "sub-1",
    copropertyId: "cop-a",
    planId: "plan-1",
    status: "active",
    startedAt: "2026-01-01T00:00:00Z",
    endedAt: null,
    createdAt: "2026-01-01T00:00:00Z",
  };

  test("an active, non-ended subscription is billable", () => {
    expect(isBillable(base, "2026-06-01T00:00:00Z")).toBe(true);
  });

  test("not billable before it starts, paused or canceled", () => {
    expect(isBillable({ ...base, startedAt: "2027-01-01T00:00:00Z" }, "2026-06-01T00:00:00Z")).toBe(false);
    expect(isBillable({ ...base, status: "paused" }, "2026-06-01T00:00:00Z")).toBe(false);
    expect(isBillable({ ...base, status: "canceled" }, "2026-06-01T00:00:00Z")).toBe(false);
  });

  test("not billable after endedAt", () => {
    expect(isBillable({ ...base, endedAt: "2026-05-01T00:00:00Z" }, "2026-06-01T00:00:00Z")).toBe(false);
    expect(isBillable({ ...base, endedAt: "2026-06-01T00:00:00Z" }, "2026-06-01T00:00:00Z")).toBe(false);
  });
});
