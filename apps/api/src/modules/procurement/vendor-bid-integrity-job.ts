// M43 daily integrity job (CEO decision 2026-12-11, condition B). Registered as `vendor-bid-integrity` with a 24 h interval.
//
// There is no worker process in this repository yet (docs/specs/apps-api.md lists queues, workers and AiRun as not built), so
// this module defines the job and its timer, and nothing starts it. The host that calls startScheduledJobs is [PENDENTE, host
// del worker]. The manual entry point (bun run vendor:bid-integrity <coproperty-id>...) stays as it is.
//
// Each run enumerates the coproperties that have openings, verifies each one on the owner connection (verifyCoproperty, in a
// coproperty-scoped owner transaction), and, for every coproperty with a divergence, calls the alert sender. A coproperty
// whose alert fails is logged as a structured error and the run goes on with the others.
//
// The enumeration is the one system-level read in this path. The owner has FORCE RLS, so it goes through
// vendor_bid_integrity_coproperties() (migration 0085), which returns coproperty ids only and admits the opening rows only
// while it runs (policy bid_openings_integrity_enumeration). It is not an RLS bypass for the app role.
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { verifyCoproperty, type OpenedBidCheck } from "./vendor-bid-integrity.ts";
import type { BidSealKeyring } from "./vendor-bid-seal.ts";

/** Name of the scheduled job, as registered. */
export const VENDOR_BID_INTEGRITY_JOB = "vendor-bid-integrity";

/** Daily: 24 hours in milliseconds. */
export const DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** The alert for a coproperty whose stored openings diverge from their commitments. Ids and counts only: no values. */
export type IntegrityAlert = {
  job: typeof VENDOR_BID_INTEGRITY_JOB;
  coproperty_id: string;
  divergent: number;
};

/** Delivers an alert. Production uses logIntegrityAlert until an alert channel exists (see the spec, alerts list). */
export type AlertSender = (alert: IntegrityAlert) => Promise<void>;

export type IntegrityJobDeps = {
  keyring: BidSealKeyring;
  alert: AlertSender;
  /** Defaults to enumerateCoPropertiesWithOpenings. Injected by tests. */
  enumerate?: () => Promise<string[]>;
  /** Defaults to verifyCoproperty. Injected by tests. */
  verify?: (copropertyId: string, keyring: BidSealKeyring) => Promise<OpenedBidCheck>;
};

export type IntegrityJobRun = {
  coproperties: number;
  checked: number;
  divergent: number;
};

export type ScheduledJob = {
  name: string;
  intervalMs: number;
  run: () => Promise<void>;
};

/**
 * Coproperty ids that have at least one opening. Runs in its own owner transaction, with no coproperty scope: the function
 * sets the enumeration GUC for that transaction only. It returns ids, never amounts, references or commitments.
 */
export async function enumerateCoPropertiesWithOpenings(): Promise<string[]> {
  const rows = (await db.transaction((tx) =>
    tx.execute(sql`select vendor_bid_integrity_coproperties() as id`),
  )) as unknown as Array<{ id: string }>;
  return rows.map((row) => row.id);
}

/** The default alert sender while no alert channel exists: one structured error line per alert, no values. */
export const logIntegrityAlert: AlertSender = async (alert) => {
  console.error("vendor_bid_integrity_alert", { ...alert, channel: "none [PENDENTE canal de alerta]" });
};

/** One run of the job: verify every coproperty with openings, alert on each divergence. */
export async function runVendorBidIntegrityJob(deps: IntegrityJobDeps): Promise<IntegrityJobRun> {
  const enumerate = deps.enumerate ?? enumerateCoPropertiesWithOpenings;
  const verify = deps.verify ?? verifyCoproperty;
  const copropertyIds = await enumerate();

  const run: IntegrityJobRun = { coproperties: copropertyIds.length, checked: 0, divergent: 0 };
  for (const copropertyId of copropertyIds) {
    const result = await verify(copropertyId, deps.keyring);
    run.checked += result.checked;
    if (result.divergent.length === 0) continue;
    run.divergent += result.divergent.length;
    try {
      await deps.alert({ job: VENDOR_BID_INTEGRITY_JOB, coproperty_id: copropertyId, divergent: result.divergent.length });
    } catch (err) {
      console.error("vendor_bid_integrity_alert_failed", { job: VENDOR_BID_INTEGRITY_JOB, coproperty_id: copropertyId, error: String(err) });
    }
  }
  return run;
}

/** The job definitions to register. The only job here is the daily vendor-bid-integrity run. */
export function buildScheduledJobs(deps: IntegrityJobDeps): ScheduledJob[] {
  return [
    {
      name: VENDOR_BID_INTEGRITY_JOB,
      intervalMs: DAILY_INTERVAL_MS,
      run: async () => {
        await runVendorBidIntegrityJob(deps);
      },
    },
  ];
}

export type SchedulerTimers = {
  setInterval: (handler: () => void, ms: number) => unknown;
  clearInterval: (handle: unknown) => void;
  onError: (job: string, err: unknown) => void;
};

/** Starts each job on its interval. Returns the function that stops them all. A failed run is reported, not rethrown. */
export function startScheduledJobs(
  jobs: ScheduledJob[],
  timers: SchedulerTimers = {
    setInterval: (handler, ms) => setInterval(handler, ms),
    clearInterval: (handle) => clearInterval(handle as ReturnType<typeof setInterval>),
    onError: (job, err) => console.error("scheduled_job_failed", { job, error: String(err) }),
  },
): () => void {
  const handles = jobs.map((job) =>
    timers.setInterval(() => {
      job.run().catch((err: unknown) => timers.onError(job.name, err));
    }, job.intervalMs),
  );
  return () => {
    for (const handle of handles) timers.clearInterval(handle);
  };
}
