// M34-1: scheduled publication of signed head checkpoints (CEO decision 2026-12-11).
//
// Off unless AUDIT_CHECKPOINT_URL is set: with no URL the API boots and nothing runs. With a URL, the interval comes from
// AUDIT_CHECKPOINT_INTERVAL_MIN (positive minutes, required), the key from AUDIT_CHAIN_HMAC_KEY (required), and the sink
// is HTTPS only. A misconfigured URL or interval fails at boot, before the server listens.
//
// The list of coproperties to checkpoint is injected. Reading every head across tenants needs a privileged, narrowly
// scoped read function (separate review by the CISO); until it exists, the default lister returns no coproperties.
import type { DbTx } from "../../tenant/rls.ts";
import { httpCheckpointSink, loadAuditChainKey, publishCheckpointOnce, type AuditChainKey, type CheckpointSink } from "./audit-log.ts";

export interface CheckpointSchedule {
  url: string;
  intervalMs: number;
}

/** Reads the schedule from the environment. Returns null (off) when AUDIT_CHECKPOINT_URL is not set. */
export function checkpointScheduleFromEnv(env: Record<string, string | undefined>): CheckpointSchedule | null {
  const url = env.AUDIT_CHECKPOINT_URL;
  if (!url) return null;
  const minutes = Number(env.AUDIT_CHECKPOINT_INTERVAL_MIN);
  if (!env.AUDIT_CHECKPOINT_INTERVAL_MIN || !Number.isFinite(minutes) || minutes <= 0) {
    throw new Error("audit_checkpoint_interval_invalid: AUDIT_CHECKPOINT_INTERVAL_MIN must be a positive number of minutes");
  }
  // Validates https as well, so a plain-http URL stops the boot.
  httpCheckpointSink(url);
  return { url, intervalMs: minutes * 60_000 };
}

export interface CheckpointRunner {
  runTenant: <T>(copropertyId: string, fn: (tx: DbTx) => Promise<T>) => Promise<T>;
  listCopropertyIds: () => Promise<string[]>;
  log: (message: string) => void;
}

/**
 * Starts the interval when the schedule is set. Returns a stop function (a no-op when off). A failed publication is logged
 * and retried at the next tick: it never stops the API.
 */
export function startAuditCheckpointing(
  env: Record<string, string | undefined>,
  runner: CheckpointRunner,
  options: { key?: AuditChainKey; sink?: CheckpointSink } = {},
): () => void {
  const schedule = checkpointScheduleFromEnv(env);
  if (!schedule) return () => {};
  const key = options.key ?? loadAuditChainKey(env);
  const sink = options.sink ?? httpCheckpointSink(schedule.url);
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      for (const copropertyId of await runner.listCopropertyIds()) {
        await publishCheckpointOnce((fn) => runner.runTenant(copropertyId, fn), copropertyId, key, sink);
      }
    } catch (error) {
      runner.log(`audit checkpoint publication failed: ${(error as Error).message}`);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => void tick(), schedule.intervalMs);
  return () => clearInterval(timer);
}
