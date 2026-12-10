// M65 slice 10 (G-LK, walkie): a coproperty's channels are rows under tenant RLS. Needs TEST_DATABASE_URL, and runs in
// the CI "Tenant RLS (Postgres)" job.
import { beforeAll, describe, expect, test } from "bun:test";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import { coproperties, managementCompanies, walkieChannels } from "../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../tenant/dev-store.ts";
import { enterTenantContext, enterUserContext, type DbTx } from "../tenant/rls.ts";
import { ensureDefaultWalkieChannels } from "./walkie-channels.ts";
import { DEFAULT_WALKIE_CHANNELS } from "./walkie.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const scopeA = { userId: DEV_USER_ALPHA, copropertyId: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };
const scopeB = { userId: DEV_USER_ALPHA, copropertyId: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };
const ROLLBACK = Symbol("rollback");

/** Runs fn under a tenant scope as the app role and always rolls back, so the suite leaves no writes behind. */
async function inScope<T>(scope: typeof scopeA, fn: (tx: DbTx) => Promise<T>): Promise<T> {
  try {
    return await db.transaction(async (tx) => {
      await enterUserContext(tx, scope.userId);
      await enterTenantContext(tx, scope);
      const value = await fn(tx);
      throw Object.assign(new Error("rollback"), { value, [ROLLBACK]: true });
    });
  } catch (err) {
    const e = err as Error & { value?: T; [ROLLBACK]?: boolean };
    if (e[ROLLBACK]) return e.value as T;
    throw err;
  }
}

describe.skipIf(!DB_TESTS)("walkie channels: tenant isolation", () => {
  beforeAll(async () => {
    // The dev ids are not seeded on every database, and walkie_channel references user and coproperties.
    const now = new Date();
    await db
      .insert(user)
      .values({ id: DEV_USER_ALPHA, name: "walkie", email: `${DEV_USER_ALPHA}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
      .onConflictDoNothing();
    await db.insert(managementCompanies).values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "walkie test" }).onConflictDoNothing();
    await db
      .insert(coproperties)
      .values([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "B", countryCode: "CO" },
      ])
      .onConflictDoNothing();
  });

  test("the defaults are seeded once for the coproperty", async () => {
    const channels = await inScope(scopeA, async (tx) => {
      await ensureDefaultWalkieChannels(tx, DEV_COPROPERTY_A);
      await ensureDefaultWalkieChannels(tx, DEV_COPROPERTY_A);
      return tx.select().from(walkieChannels);
    });
    expect(channels.length).toBe(DEFAULT_WALKIE_CHANNELS.length);
  });

  test("tenant B never reads tenant A's channels, even in the same transaction", async () => {
    const seenByB = await inScope(scopeA, async (tx) => {
      await ensureDefaultWalkieChannels(tx, DEV_COPROPERTY_A);
      await enterTenantContext(tx, scopeB);
      return tx.select().from(walkieChannels);
    });
    // B may hold its own default channels (HTTP suites seed them in the same database); it must see none of A's.
    expect(seenByB.filter((c) => c.copropertyId === DEV_COPROPERTY_A)).toEqual([]);
  });

  test("tenant B cannot write a channel that names coproperty A", async () => {
    await expect(
      inScope(scopeB, (tx) =>
        tx.insert(walkieChannels).values({ copropertyId: DEV_COPROPERTY_A, slug: "x", displayName: "x" }),
      ),
    ).rejects.toThrow();
  });
});
