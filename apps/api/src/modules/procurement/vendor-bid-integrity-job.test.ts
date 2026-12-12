// M43 daily integrity job (CEO decision 2026-12-11, condition B): registration, the daily interval, and the alert path with a
// stub alert sender. No database: the enumeration and the verification are injected. The database path (real enumeration,
// real tampered opening, real alert) is in vendor-bid-integrity.test.ts.
import { describe, expect, test } from "bun:test";
import { testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";
import {
  DAILY_INTERVAL_MS,
  VENDOR_BID_INTEGRITY_JOB,
  buildScheduledJobs,
  runVendorBidIntegrityJob,
  startScheduledJobs,
  type IntegrityAlert,
  type SchedulerTimers,
} from "./vendor-bid-integrity-job.ts";

const keyring = testBidSealKeyring();

describe("vendor-bid-integrity job registration (CEO condition B)", () => {
  test("the job is registered as vendor-bid-integrity with a daily interval (24 h)", () => {
    const jobs = buildScheduledJobs({ keyring, alert: async () => {} });
    expect(jobs.map((job) => job.name)).toEqual([VENDOR_BID_INTEGRITY_JOB]);
    expect(VENDOR_BID_INTEGRITY_JOB).toBe("vendor-bid-integrity");
    expect(jobs[0]!.intervalMs).toBe(86_400_000);
    expect(DAILY_INTERVAL_MS).toBe(86_400_000);
  });

  test("startScheduledJobs schedules the job at the daily interval and stop clears it", () => {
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
    const stop = startScheduledJobs(buildScheduledJobs({ keyring, alert: async () => {} }), timers);
    expect(scheduled.map((s) => s.ms)).toEqual([86_400_000]);
    stop();
    expect(cleared).toEqual([1]);
  });

  test("a failed scheduled run is reported to onError and does not escape the timer", async () => {
    const errors: Array<{ job: string; err: unknown }> = [];
    let handler: (() => void) | undefined;
    const failing = [{ name: "vendor-bid-integrity", intervalMs: DAILY_INTERVAL_MS, run: async () => Promise.reject(new Error("db down")) }];
    startScheduledJobs(failing, {
      setInterval: (h) => {
        handler = h;
        return 1;
      },
      clearInterval: () => {},
      onError: (job, err) => errors.push({ job, err }),
    });
    handler!();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(errors).toHaveLength(1);
    expect(errors[0]!.job).toBe("vendor-bid-integrity");
  });
});

describe("vendor-bid-integrity job alert path (CEO condition B, stub alert sender)", () => {
  test("a divergence in a coproperty calls the alert sender once, with the coproperty id and the count only", async () => {
    const alerts: IntegrityAlert[] = [];
    const run = await runVendorBidIntegrityJob({
      keyring,
      alert: async (alert) => {
        alerts.push(alert);
      },
      enumerate: async () => ["co-1", "co-2"],
      verify: async (copropertyId) =>
        copropertyId === "co-1" ? { checked: 3, divergent: ["bid-a"] } : { checked: 2, divergent: [] },
      record: async () => {},
    });
    expect(alerts).toEqual([{ job: "vendor-bid-integrity", coproperty_id: "co-1", divergent: 1 }]);
    expect(run).toEqual({ coproperties: 2, checked: 5, divergent: 1 });
  });

  test("no divergence: the alert sender is not called", async () => {
    let called = 0;
    await runVendorBidIntegrityJob({
      keyring,
      alert: async () => {
        called += 1;
      },
      enumerate: async () => ["co-1"],
      verify: async () => ({ checked: 4, divergent: [] }),
    });
    expect(called).toBe(0);
  });

  test("a failing alert is logged and the run still verifies the other coproperties", async () => {
    const verified: string[] = [];
    const errors: unknown[][] = [];
    const originalError = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };
    try {
      await runVendorBidIntegrityJob({
        keyring,
        alert: async () => {
          throw new Error("channel down");
        },
        enumerate: async () => ["co-1", "co-2"],
        verify: async (copropertyId) => {
          verified.push(copropertyId);
          return { checked: 1, divergent: ["bid-x"] };
        },
        record: async () => {},
      });
    } finally {
      console.error = originalError;
    }
    expect(verified).toEqual(["co-1", "co-2"]);
    expect(errors.map((args) => JSON.parse(String(args[0])).msg)).toEqual(["vendor_bid_integrity_alert_failed", "vendor_bid_integrity_alert_failed"]);
  });
});

describe("vendor-bid-integrity job persistence (CISO review item 2, stub record)", () => {
  test("each divergent bid id is handed to the record step, per coproperty, with no values", async () => {
    const recorded: Array<{ copropertyId: string; bidIds: string[] }> = [];
    await runVendorBidIntegrityJob({
      keyring,
      alert: async () => {},
      enumerate: async () => ["co-1", "co-2"],
      verify: async (copropertyId) =>
        copropertyId === "co-1" ? { checked: 3, divergent: ["bid-a", "bid-b"] } : { checked: 2, divergent: [] },
      record: async (copropertyId, bidIds) => {
        recorded.push({ copropertyId, bidIds });
      },
    });
    expect(recorded).toEqual([{ copropertyId: "co-1", bidIds: ["bid-a", "bid-b"] }]);
  });

  test("a persistence failure is logged, the alert is still sent, the other coproperties run, and the run throws", async () => {
    const verified: string[] = [];
    const alerts: IntegrityAlert[] = [];
    const errors: unknown[][] = [];
    const originalError = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };
    let thrown: unknown;
    try {
      await runVendorBidIntegrityJob({
        keyring,
        alert: async (alert) => {
          alerts.push(alert);
        },
        enumerate: async () => ["co-1", "co-2"],
        verify: async (copropertyId) => {
          verified.push(copropertyId);
          return { checked: 1, divergent: ["bid-x"] };
        },
        record: async (copropertyId) => {
          if (copropertyId === "co-1") throw new Error("insert refused");
        },
      });
    } catch (err) {
      thrown = err;
    } finally {
      console.error = originalError;
    }
    expect(verified).toEqual(["co-1", "co-2"]);
    expect(alerts.map((alert) => alert.coproperty_id)).toEqual(["co-1", "co-2"]);
    expect(errors.map((args) => JSON.parse(String(args[0])).msg)).toEqual(["vendor_bid_integrity_record_failed"]);
    expect(JSON.stringify(errors)).not.toMatch(/bid-x/);
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toMatch(/not persisted for 1 coproperties/);
  });

  test("no divergence: nothing is recorded and the run does not throw", async () => {
    let recorded = 0;
    await runVendorBidIntegrityJob({
      keyring,
      alert: async () => {},
      enumerate: async () => ["co-1"],
      verify: async () => ({ checked: 4, divergent: [] }),
      record: async () => {
        recorded += 1;
      },
    });
    expect(recorded).toBe(0);
  });
});
