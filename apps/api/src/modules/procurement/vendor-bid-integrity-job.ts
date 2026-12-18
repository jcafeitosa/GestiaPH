// M43 daily integrity job (CEO decision 2026-12-11, condition B). Registered as `vendor-bid-integrity` with a 24 h interval.
//
// Hosted by the worker process (src/worker.ts, `bun run --cwd apps/api worker`) when
// VENDOR_BID_INTEGRITY_JOB_ENABLED=1: it calls startScheduledJobs, so a run happens every 24 h (the first one a full
// interval after the worker starts) and each run leaves one structured completion line. Off by default. The manual entry
// point (bun run vendor:bid-integrity <coproperty-id>...) stays as it is and does not replace the scheduled job. The job
// is a GATE for enabling real bid opening in production (M43 spec, §8 and §9; see opening-gate.ts).
//
// Each run enumerates the coproperties that have openings, verifies each one on the owner connection (verifyCoproperty, in a
// coproperty-scoped owner transaction), and, for every coproperty with a divergence:
//   1. persists one row per divergent opening in vendor_bid_integrity_alerts (ids only, migration 0092), and
//   2. calls the alert sender (the structured console line, until an alert channel exists).
// A coproperty whose persistence or alert fails is logged as a structured error and the run goes on with the others; a run
// with any persistence failure then throws, so the scheduler reports it.
//
// The enumeration is the one system-level read in this path. It goes through vendor_bid_integrity_coproperties() (migration
// 0085), which reads bid_opening_index: coproperty ids only, never the openings. It is not an RLS bypass for the app role.
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { enterOwnerTenantScope } from "../../tenant/rls.ts";
import { vendorBidIntegrityAlerts } from "../../db/schema.ts";
import { verifyCoproperty, type OpenedBidCheck } from "./vendor-bid-integrity.ts";
import type { BidSealKeyring } from "./vendor-bid-seal.ts";
import { logError, logInfo } from "../../observability/logger.ts";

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
  /** Defaults to recordIntegrityDivergences. Injected by tests. Receives bid ids only. */
  record?: (copropertyId: string, bidIds: string[]) => Promise<void>;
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
 * Coproperty ids that have at least one opening, read from bid_opening_index through vendor_bid_integrity_coproperties().
 * Runs in its own owner transaction, with no coproperty scope. It returns ids, never amounts, references or commitments.
 */
export async function enumerateCoPropertiesWithOpenings(): Promise<string[]> {
  const rows = (await db.transaction((tx) =>
    tx.execute(sql`select vendor_bid_integrity_coproperties() as id`),
  )) as unknown as Array<{ id: string }>;
  return rows.map((row) => row.id);
}

/**
 * Persists one vendor_bid_integrity_alerts row per divergent bid, in the coproperty's owner scope (RLS FORCE applies to the
 * owner too, so the scope is required). Ids only: no amount, reference or commitment is written.
 */
export async function recordIntegrityDivergences(copropertyId: string, bidIds: string[]): Promise<void> {
  if (bidIds.length === 0) return;
  await db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, copropertyId);
    await tx.insert(vendorBidIntegrityAlerts).values(
      bidIds.map((bidId) => ({ copropertyId, job: VENDOR_BID_INTEGRITY_JOB, bidId })),
    );
  });
}

/** The default alert sender while no alert channel exists: one structured error line per alert, no values. */
export const logIntegrityAlert: AlertSender = async (alert) => {
  logError("vendor_bid_integrity_alert", { ...alert, channel: "none [PENDENTE canal de alerta]" });
};

/**
 * One run of the job: verify every coproperty with openings, persist and alert on each divergence. A persistence failure is
 * logged per coproperty and the run goes on; the run then throws, so a lost record is never silent.
 */
export async function runVendorBidIntegrityJob(deps: IntegrityJobDeps): Promise<IntegrityJobRun> {
  const enumerate = deps.enumerate ?? enumerateCoPropertiesWithOpenings;
  const verify = deps.verify ?? verifyCoproperty;
  const record = deps.record ?? recordIntegrityDivergences;
  const copropertyIds = await enumerate();

  const run: IntegrityJobRun = { coproperties: copropertyIds.length, checked: 0, divergent: 0 };
  const recordFailures: string[] = [];
  for (const copropertyId of copropertyIds) {
    const result = await verify(copropertyId, deps.keyring);
    run.checked += result.checked;
    if (result.divergent.length === 0) continue;
    run.divergent += result.divergent.length;
    try {
      await record(copropertyId, result.divergent);
    } catch (err) {
      recordFailures.push(copropertyId);
      logError("vendor_bid_integrity_record_failed", { job: VENDOR_BID_INTEGRITY_JOB, coproperty_id: copropertyId, divergent: result.divergent.length }, err);
    }
    try {
      await deps.alert({ job: VENDOR_BID_INTEGRITY_JOB, coproperty_id: copropertyId, divergent: result.divergent.length });
    } catch (err) {
      logError("vendor_bid_integrity_alert_failed", { job: VENDOR_BID_INTEGRITY_JOB, coproperty_id: copropertyId }, err);
    }
  }
  if (recordFailures.length > 0) {
    throw new Error(`vendor_bid_integrity: divergences not persisted for ${recordFailures.length} coproperties`);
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
        const result = await runVendorBidIntegrityJob(deps);
        // One structured line per successful run (counts only, never bid values): this is the operational evidence
        // the opening gate asks for before real opening is enabled in production (M43 spec §9, condition B).
        logInfo("vendor_bid_integrity_run_completed", {
          job: VENDOR_BID_INTEGRITY_JOB,
          coproperties: result.coproperties,
          checked: result.checked,
          divergent: result.divergent,
        });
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
    onError: (job, err) => logError("scheduled_job_failed", { job }, err),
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
