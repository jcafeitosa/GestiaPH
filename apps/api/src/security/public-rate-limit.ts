// Fixed-window quota for public routes without a session (M43 vendor portal). Counters live in Better Auth's
// rate_limit table, the same shared store as the auth limits (auth/auth.ts), so every API instance sees one counter.
// The table has no RLS, so this runs on the plain connection. Keys carry their own prefix and never collide with
// Better Auth's keys. A per-key advisory lock serialises the read-modify-write.
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { rateLimit } from "../db/auth-schema.ts";

export type QuotaLimit = { max: number; windowMs: number };

/**
 * Counts one request against `key`. Returns false when the window's quota is already used up (the request is not
 * counted). The window starts at its first request and does not slide: after `windowMs` the counter restarts.
 */
export async function consumePublicQuota(key: string, limit: QuotaLimit, nowMs: number = Date.now()): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);
    const [row] = await tx
      .select({ id: rateLimit.id, count: rateLimit.count, lastRequest: rateLimit.lastRequest })
      .from(rateLimit)
      .where(eq(rateLimit.key, key))
      .limit(1);

    if (!row || row.lastRequest <= nowMs - limit.windowMs) {
      if (row) {
        await tx.update(rateLimit).set({ count: 1, lastRequest: nowMs }).where(eq(rateLimit.id, row.id));
      } else {
        await tx.insert(rateLimit).values({ id: randomUUID(), key, count: 1, lastRequest: nowMs });
      }
      return true;
    }
    if (row.count >= limit.max) return false;
    await tx.update(rateLimit).set({ count: row.count + 1 }).where(eq(rateLimit.id, row.id));
    return true;
  });
}
