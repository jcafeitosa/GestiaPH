// Fixed-window quota for public routes without a session (M43 vendor portal). Counters live in the rate_limit table that
// Better Auth also uses (auth/auth.ts), so every API instance sees one counter. The table is auth-domain: migration
// 0116 grants it to gestiaph_auth only, so the quota runs on authDb and gestiaph_api has no access to it. Keys carry
// their own prefix and never collide with Better Auth's keys. The read-modify-write is serialised by a row lock on one
// of 1024 fixed buckets (migration 0155, #286): no advisory key, and no request key reaches pg_locks. UNIQUE(key)
// (migration 0085) makes the insert-or-reset an upsert that cannot create a second row for one key.
import { createHash, randomUUID } from "node:crypto";
import { asc, eq, inArray, lt, sql } from "drizzle-orm";
import { authDb } from "../db/client.ts";
import { rateLimit } from "../db/auth-schema.ts";
import { logError } from "./../observability/logger.ts";

export type QuotaLimit = { max: number; windowMs: number };

/** Buckets of the quota lock (migration 0155). Fixed: the lock table never grows. */
export const RATE_LIMIT_BUCKETS = 1024;

/** Maps a quota key to its lock bucket: first four bytes of its sha256, mod RATE_LIMIT_BUCKETS. Deterministic. */
export function rateLimitBucketOf(key: string): number {
  return createHash("sha256").update(key).digest().readUInt32BE(0) % RATE_LIMIT_BUCKETS;
}

/**
 * Rows whose last request is older than this are purged. It must be at least the largest window of any public quota
 * (handlers.ts PUBLIC_VENDOR_LIMITS; checked by a test). Better Auth's windows are at most 900 s, so the purge never
 * ends a live window of either kind.
 */
export const PUBLIC_QUOTA_RETENTION_MS = 60 * 60_000;

/** Rows removed per purge. Bounded so one call never holds a long delete. */
export const PURGE_BATCH_SIZE = 100;

/** The purge runs on about one call in this many, so most requests pay nothing for it. */
export const PURGE_ONE_IN = 50;

/**
 * Injectable clock and random source. Production uses the defaults; tests pass fixed values so the purge is deterministic.
 */
export type QuotaOptions = {
  nowMs?: number;
  /** Returns a value in [0, 1). The purge runs when `random() * PURGE_ONE_IN < 1`. */
  random?: () => number;
};

/**
 * Counts one request against `key`. Returns false when the window's quota is already used up (the request is not
 * counted). The window starts at its first request and does not slide: after `windowMs` the counter restarts.
 * The connection is released before this returns, so callers must not hold a transaction of their own around it
 * (a second connection taken while one is held starves the pool; see the M43 pool test).
 *
 * Lock wait: the bucket lock has lock_timeout = 3 s (migration 0155). A holder that keeps the bucket longer makes this
 * call reject with the database error (SQLSTATE 55P03) and roll back, so nothing is counted and the request is not
 * admitted. Callers do not catch it: the route answers with its unhandled-error response (500), not with 429.
 */
export async function consumePublicQuota(key: string, limit: QuotaLimit, options: QuotaOptions = {}): Promise<boolean> {
  const nowMs = options.nowMs ?? Date.now();
  const random = options.random ?? Math.random;
  const admitted = await authDb.transaction(async (tx) => {
    await tx.execute(sql`select public.lock_rate_limit_bucket(${rateLimitBucketOf(key)})`);
    const [row] = await tx
      .select({ id: rateLimit.id, count: rateLimit.count, lastRequest: rateLimit.lastRequest })
      .from(rateLimit)
      .where(eq(rateLimit.key, key))
      .limit(1);

    if (!row || row.lastRequest <= nowMs - limit.windowMs) {
      // Upsert on the unique key: a row left by an expired window (or a concurrent writer) is reset, never duplicated.
      await tx
        .insert(rateLimit)
        .values({ id: randomUUID(), key, count: 1, lastRequest: nowMs })
        .onConflictDoUpdate({ target: rateLimit.key, set: { count: 1, lastRequest: nowMs } });
      return true;
    }
    if (row.count >= limit.max) return false;
    await tx.update(rateLimit).set({ count: row.count + 1 }).where(eq(rateLimit.id, row.id));
    return true;
  });

  if (random() * PURGE_ONE_IN < 1) {
    // Opportunistic and best effort: a failed purge must not fail the request that triggered it.
    await purgeExpiredQuotas(nowMs - PUBLIC_QUOTA_RETENTION_MS).catch((err: unknown) => {
      logError("rate_limit_purge_failed", {}, err);
    });
  }
  return admitted;
}

/**
 * Deletes at most PURGE_BATCH_SIZE rows whose last request is before `cutoffMs`, oldest first, so which rows go is
 * deterministic. Returns how many were deleted. The subquery is bounded by LIMIT, so repeated calls drain the table
 * without one large delete.
 */
export async function purgeExpiredQuotas(cutoffMs: number): Promise<number> {
  const stale = authDb
    .select({ id: rateLimit.id })
    .from(rateLimit)
    .where(lt(rateLimit.lastRequest, cutoffMs))
    .orderBy(asc(rateLimit.lastRequest))
    .limit(PURGE_BATCH_SIZE);
  const deleted = await authDb
    .delete(rateLimit)
    .where(inArray(rateLimit.id, stale))
    .returning({ id: rateLimit.id });
  return deleted.length;
}
