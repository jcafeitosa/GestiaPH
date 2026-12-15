// M43 worker host (condition B): the job is scheduled only when enabled, at the daily interval, and stop clears it.
// No database: the timers are injected, so this proves the host wiring, not the job itself (vendor-bid-integrity-job.test.ts).
import { describe, expect, test } from "bun:test";
import { startIntegrityWorker } from "./worker.ts";
import { testBidSealKeyring } from "./modules/procurement/vendor-bid-seal-fixture.ts";
import { DAILY_INTERVAL_MS, type SchedulerTimers } from "./modules/procurement/vendor-bid-integrity-job.ts";

const keyring = testBidSealKeyring();

function recordingTimers() {
  const scheduled: Array<{ ms: number; handler: () => void }> = [];
  const cleared: unknown[] = [];
  const timers: SchedulerTimers = {
    setInterval: (handler, ms) => {
      scheduled.push({ ms, handler });
      return scheduled.length;
    },
    clearInterval: (handle) => cleared.push(handle),
    onError: () => {},
  };
  return { scheduled, cleared, timers };
}

describe("integrity worker host", () => {
  test("disabled: nothing is scheduled", () => {
    const { scheduled, timers } = recordingTimers();
    expect(startIntegrityWorker(false, { keyring, timers })).toBeNull();
    expect(scheduled).toEqual([]);
  });

  test("disabled without a keyring stays off; enabled without one refuses to start", () => {
    const { scheduled, timers } = recordingTimers();
    expect(startIntegrityWorker(false, { timers })).toBeNull();
    expect(scheduled).toEqual([]);
    expect(() => startIntegrityWorker(true, { timers })).toThrow("bid seal keyring");
  });

  test("enabled: the daily job is scheduled and stop clears it", () => {
    const { scheduled, cleared, timers } = recordingTimers();
    const stop = startIntegrityWorker(true, { keyring, timers });
    expect(stop).not.toBeNull();
    expect(scheduled.map((s) => s.ms)).toEqual([DAILY_INTERVAL_MS]);
    stop?.();
    expect(cleared).toEqual([1]);
  });
});
