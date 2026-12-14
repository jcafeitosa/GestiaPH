// Worker host for scheduled jobs (M43 integrity job, spec §8/§9 condition B). It is a separate process from the HTTP
// server: `bun run --cwd apps/api worker`. Today it hosts only the daily vendor-bid-integrity run, and only when
// VENDOR_BID_INTEGRITY_JOB_ENABLED=1 (off by default; see modules/procurement/opening-gate.ts).
//
// The HTTP server's opening gate (app.ts) is the other half: in production, opening requires this host to be enabled
// (assertOpeningGate at boot). The worker logs one structured line per run so the SRE has evidence before enabling it.
import { closePool } from "./db/client.ts";
import { env } from "./env.ts";
import { logError, logInfo } from "./observability/logger.ts";
import { installProcessErrorHandlers } from "./observability/process-errors.ts";
import { createShutdown, installShutdownHandlers } from "./shutdown.ts";
import {
  DAILY_INTERVAL_MS,
  buildScheduledJobs,
  logIntegrityAlert,
  startScheduledJobs,
  type SchedulerTimers,
} from "./modules/procurement/vendor-bid-integrity-job.ts";
import { vendorBidIntegrityJobEnabled } from "./modules/procurement/opening-gate.ts";
import { loadBidSealKeyring, type BidSealKeyring } from "./modules/procurement/vendor-bid-seal.ts";

export type IntegrityWorkerDeps = {
  /** Required only when the worker is enabled; a disabled worker must not need seal keys to stay off. */
  keyring?: BidSealKeyring;
  timers?: SchedulerTimers;
};

/**
 * Starts the integrity job when enabled and returns the stop function (null when disabled: nothing is scheduled).
 * The timer wraps the job: a failed run is reported by startScheduledJobs and never escapes the interval.
 */
export function startIntegrityWorker(enabled: boolean, deps: IntegrityWorkerDeps): (() => void) | null {
  if (!enabled) return null;
  if (!deps.keyring) throw new Error("integrity worker requires the bid seal keyring when enabled");
  const jobs = buildScheduledJobs({ keyring: deps.keyring, alert: logIntegrityAlert });
  return startScheduledJobs(jobs, deps.timers);
}

function main(): void {
  let faultDrain: (() => Promise<unknown>) | undefined;
  installProcessErrorHandlers(process, (code) => process.exit(code), () => faultDrain?.() ?? Promise.resolve());

  // The worker needs the database and, only when enabled, the M43 seal keys; not the HTTP server variables
  // (no assertServerEnv). A disabled worker loads no keyring, so it can idle off in a deployment without seal keys.
  const enabled = vendorBidIntegrityJobEnabled();
  const keyring = enabled ? loadBidSealKeyring(env.VENDOR_BID_SEAL, env.NODE_ENV) : undefined;
  const stop = startIntegrityWorker(enabled, { keyring });
  if (stop) {
    logInfo("integrity_worker_started", { job: "vendor-bid-integrity", interval_ms: DAILY_INTERVAL_MS });
  } else {
    logInfo("integrity_worker_disabled", { job: "vendor-bid-integrity", reason: "VENDOR_BID_INTEGRITY_JOB_ENABLED is not 1" });
  }

  const shutdown = createShutdown({
    stopServer: async () => {
      stop?.();
    },
    closePool,
    log: (event: string, fields?: Record<string, unknown>) =>
      event.endsWith("_failed") || event.endsWith("_timeout") ? logError(event, fields) : logInfo(event, fields),
    exit: (code) => process.exit(code),
    timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
  });
  installShutdownHandlers(shutdown, process);
  faultDrain = () => shutdown("unhandledRejection", true);
}

if (import.meta.main) main();
