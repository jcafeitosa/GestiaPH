// M43 public quota (security/public-rate-limit.ts) against Postgres: the fixed window, the UNIQUE(key) race, and the
// bounded purge. Runs only when TEST_DATABASE_URL is set (the tenant-rls CI job sets it).
import { afterAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq, like } from "drizzle-orm";
import { db } from "../db/client.ts";
import { rateLimit } from "../db/auth-schema.ts";
import {
  consumePublicQuota,
  PUBLIC_QUOTA_RETENTION_MS,
  PURGE_BATCH_SIZE,
  purgeExpiredQuotas,
} from "./public-rate-limit.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const PREFIX = `test-quota-${randomUUID()}:`;
const now = Date.UTC(2026, 11, 10, 12, 0, 0);
const hour = 60 * 60_000;
/** A draw that never triggers the opportunistic purge (0.99 * PURGE_ONE_IN >= 1), so these tests see only their own rows. */
const NO_PURGE = () => 0.99;

describe.skipIf(!enabled)("public quota (Postgres)", () => {
  afterAll(async () => {
    await db.delete(rateLimit).where(like(rateLimit.key, `${PREFIX}%`));
  });

  test("the window admits max requests, refuses the next, and restarts after windowMs", async () => {
    const key = `${PREFIX}window`;
    const limit = { max: 3, windowMs: 10 * 60_000 };
    const admitted = [];
    for (let i = 0; i < 4; i++) admitted.push(await consumePublicQuota(key, limit, { nowMs: now + i, random: NO_PURGE }));
    expect(admitted).toEqual([true, true, true, false]);

    expect(await consumePublicQuota(key, limit, { nowMs: now + limit.windowMs + 1, random: NO_PURGE })).toBe(true);
  });

  test("UNIQUE(key): concurrent first requests on one key keep one counter row and exactly max admissions", async () => {
    const key = `${PREFIX}race`;
    const limit = { max: 5, windowMs: hour };
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => consumePublicQuota(key, limit, { nowMs: now + i, random: NO_PURGE })));
    expect(results.filter(Boolean)).toHaveLength(5);

    const rows = await db.select({ id: rateLimit.id }).from(rateLimit).where(eq(rateLimit.key, key));
    expect(rows).toHaveLength(1);
  });

  test("the database refuses a second row for one key (the constraint the upsert relies on)", async () => {
    const key = `${PREFIX}constraint`;
    await db.insert(rateLimit).values({ id: randomUUID(), key, count: 1, lastRequest: now });
    let refused = false;
    try {
      await db.insert(rateLimit).values({ id: randomUUID(), key, count: 1, lastRequest: now });
    } catch {
      refused = true;
    }
    expect(refused).toBe(true);
  });

  test("the purge deletes rows older than the cutoff and keeps fresh ones", async () => {
    const stale = `${PREFIX}stale`;
    const fresh = `${PREFIX}fresh`;
    await db.insert(rateLimit).values([
      { id: randomUUID(), key: stale, count: 3, lastRequest: now - PUBLIC_QUOTA_RETENTION_MS - hour },
      { id: randomUUID(), key: fresh, count: 1, lastRequest: now - 60_000 },
    ]);

    await purgeExpiredQuotas(now - PUBLIC_QUOTA_RETENTION_MS);

    expect(await db.select({ id: rateLimit.id }).from(rateLimit).where(eq(rateLimit.key, stale))).toHaveLength(0);
    expect(await db.select({ id: rateLimit.id }).from(rateLimit).where(eq(rateLimit.key, fresh))).toHaveLength(1);
  });

  test("the purge is deterministic: a draw under 1/PURGE_ONE_IN purges expired rows, a larger draw does not", async () => {
    const limit = { max: 3, windowMs: 10 * 60_000 };
    const kept = `${PREFIX}draw-kept`;
    const purged = `${PREFIX}draw-purged`;
    // Lowest possible timestamp: the oldest row, so the oldest-first batch always reaches it.
    await db.insert(rateLimit).values([
      { id: randomUUID(), key: kept, count: 1, lastRequest: 1 },
      { id: randomUUID(), key: purged, count: 1, lastRequest: 1 },
    ]);

    await consumePublicQuota(`${PREFIX}draw-trigger-a`, limit, { nowMs: now, random: NO_PURGE });
    expect(await db.select({ id: rateLimit.id }).from(rateLimit).where(eq(rateLimit.key, kept))).toHaveLength(1);

    await consumePublicQuota(`${PREFIX}draw-trigger-b`, limit, { nowMs: now, random: () => 0 });
    expect(await db.select({ id: rateLimit.id }).from(rateLimit).where(eq(rateLimit.key, purged))).toHaveLength(0);
  });

  test("the purge is bounded: one call deletes at most PURGE_BATCH_SIZE rows, and repeated calls drain the rest", async () => {
    const rows = Array.from({ length: PURGE_BATCH_SIZE + 50 }, (_, i) => ({
      id: randomUUID(),
      key: `${PREFIX}bulk-${i}`,
      count: 1,
      lastRequest: now - PUBLIC_QUOTA_RETENTION_MS - hour,
    }));
    await db.insert(rateLimit).values(rows);

    const first = await purgeExpiredQuotas(now - PUBLIC_QUOTA_RETENTION_MS);
    expect(first).toBeLessThanOrEqual(PURGE_BATCH_SIZE);

    let remaining = await db.select({ id: rateLimit.id }).from(rateLimit).where(like(rateLimit.key, `${PREFIX}bulk-%`));
    for (let guard = 0; remaining.length > 0 && guard < 10; guard++) {
      await purgeExpiredQuotas(now - PUBLIC_QUOTA_RETENTION_MS);
      remaining = await db.select({ id: rateLimit.id }).from(rateLimit).where(like(rateLimit.key, `${PREFIX}bulk-%`));
    }
    expect(remaining).toHaveLength(0);
  });
});
