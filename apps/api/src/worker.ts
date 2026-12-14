// M43 integrity worker host (#556). This process is the host that the spec ([PENDENTE, host del worker]) was missing:
// it starts the daily vendor-bid-integrity job on its interval, with the real dependencies (the seal keyring and the
// structured alert sender). The API process never starts it; the gate (vendor-bid-opening-gate.ts) reads
// VENDOR_BID_INTEGRITY_JOB_ENABLED, which the deployment sets only once this worker is running and has succeeded.
//
// Run it with:  bun run worker   (apps/api/package.json)  or the compose service `worker`.
import { env } from "./env.ts";
import { logInfo } from "./observability/logger.ts";
import {
  buildScheduledJobs,
  logIntegrityAlert,
  startScheduledJobs,
  type IntegrityJobDeps,
  type SchedulerTimers,
} from "./modules/procurement/vendor-bid-integrity-job.ts";
import { loadBidSealKeyring } from "./modules/procurement/vendor-bid-seal.ts";
import { assertVendorSealKeyring } from "./modules/procurement/vendor-bid-seal-keys.ts";

/**
 * Starts the vendor-bid integrity job on its interval. Returns the stop function. Timers are injectable so the
 * host can be tested without waiting a day (or without a database).
 */
export function startVendorBidIntegrityWorker(deps: IntegrityJobDeps, timers?: SchedulerTimers): () => void {
  return startScheduledJobs(buildScheduledJobs(deps), timers);
}

if (import.meta.main) {
  // The keyring is validated before the first run: an unregistered or mismatched master key must not audit with it.
  await assertVendorSealKeyring();
  const keyring = loadBidSealKeyring(env.VENDOR_BID_SEAL, env.NODE_ENV);
  const stop = startVendorBidIntegrityWorker({ keyring, alert: logIntegrityAlert });
  logInfo("vendor_bid_integrity_worker_started", { job: "vendor-bid-integrity", interval_ms: 86_400_000 });

  const shutdown = (signal: string) => {
    stop();
    logInfo("vendor_bid_integrity_worker_stopped", { signal });
    process.exit(0);
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}
