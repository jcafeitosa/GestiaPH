// M43 integrity worker host (#556): the process that actually schedules the daily job. No database here: the
// dependencies are stubs and the timers are captured, so the test proves the host wires the registered job.
import { describe, expect, test } from "bun:test";
import { testBidSealKeyring } from "./modules/procurement/vendor-bid-seal-fixture.ts";
import { DAILY_INTERVAL_MS, VENDOR_BID_INTEGRITY_JOB, type SchedulerTimers } from "./modules/procurement/vendor-bid-integrity-job.ts";
import { startVendorBidIntegrityWorker } from "./worker.ts";

describe("vendor-bid integrity worker host", () => {
  test("starts the daily job and stop clears it", () => {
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
    const stop = startVendorBidIntegrityWorker({ keyring: testBidSealKeyring(), alert: async () => {} }, timers);
    expect(scheduled.map((s) => s.ms)).toEqual([DAILY_INTERVAL_MS]);
    expect(VENDOR_BID_INTEGRITY_JOB).toBe("vendor-bid-integrity");
    stop();
    expect(cleared).toEqual([1]);
  });
});
