import { describe, expect, test } from "bun:test";
import { buildEventRegistry, startRelayLoop } from "./composition.ts";

describe("event composition root", () => {
  test("registry wires wifi and notification consumers", () => {
    const registry = buildEventRegistry();
    expect(registry.match("reservation.booking.confirmed.v1").map((h) => h.name)).toContain("wifi.event-credential.confirmed");
    expect(registry.match("reservation.booking.confirmed.v1").map((h) => h.name)).toContain("m74.push.reservation.confirmed");
    expect(registry.match("reservation.booking.created.v1").map((h) => h.name)).toContain("m74.push.reservation.created");
    expect(registry.match("reservation.booking.reminder_due.v1").map((h) => h.name)).toContain("m74.push.reservation.reminder_due");
    expect(registry.match("communications.notice.published.v1")).toHaveLength(1);
    expect(registry.match("poll.poll.published.v1")).toHaveLength(1);
    expect(registry.match("poll.poll.closed.v1")).toHaveLength(1);
  });

  test("loop never overlaps passes and stop waits for the in-flight pass", async () => {
    let passes = 0, concurrent = 0, maxConcurrent = 0;
    const timers: Array<() => void> = [];
    const loop = startRelayLoop({
      intervalMs: 1000,
      log: () => {}, logFailure: () => {},
      setTimer: (fn) => { timers.push(fn); return 0 as never; },
      clearTimer: () => {},
      pass: async () => {
        passes += 1; concurrent += 1; maxConcurrent = Math.max(maxConcurrent, concurrent);
        await new Promise((r) => setTimeout(r, 5));
        concurrent -= 1;
        return { published: 1, failed: [], heldBack: 0, unhandledTypes: [], tenants: 1 };
      },
    });
    timers.shift()?.(); // first tick
    await new Promise((r) => setTimeout(r, 20));
    timers.shift()?.(); // second tick, scheduled only after first pass finished
    await loop.stop();
    expect(passes).toBe(2);
    expect(maxConcurrent).toBe(1);
  });

  test("a failing pass is logged and the loop keeps scheduling", async () => {
    const failures: string[] = [];
    const timers: Array<() => void> = [];
    const loop = startRelayLoop({
      intervalMs: 1000,
      log: () => {}, logFailure: (event) => failures.push(event),
      setTimer: (fn) => { timers.push(fn); return 0 as never; },
      clearTimer: () => {},
      pass: async () => { throw new Error("db down"); },
    });
    timers.shift()?.();
    await new Promise((r) => setTimeout(r, 10));
    expect(failures).toEqual(["outbox_relay_pass_failed"]);
    expect(timers).toHaveLength(1);
    await loop.stop();
  });
});
