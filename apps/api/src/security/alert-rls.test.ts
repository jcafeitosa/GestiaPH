// M65 slice 11 (G-LK, security): alerts are rows under tenant RLS. Needs TEST_DATABASE_URL; runs in the CI
// "Tenant RLS (Postgres)" job.
import { beforeAll, describe, expect, test } from "bun:test";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import { securityAlerts } from "../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../tenant/dev-store.ts";
import { enterTenantContext, enterUserContext, type DbTx } from "../tenant/rls.ts";
import { ensureDevMemberships, ownerInsertManagementCompanies, ownerInsertCoproperties } from "../tenant/owner-write.ts";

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

describe.skipIf(!DB_TESTS)("security alerts: tenant isolation", () => {
  beforeAll(async () => {
    const now = new Date();
    await db
      .insert(user)
      .values({ id: DEV_USER_ALPHA, name: "alert", email: `${DEV_USER_ALPHA}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
      .onConflictDoNothing();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "alert test" });
    await ownerInsertCoproperties([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "B", countryCode: "CO" },
      ]);
    // RF-166: security_alert.raised_by_user_id now FKs to memberships.
    await ensureDevMemberships();
  });

  test("tenant A sees its own alert", async () => {
    const rows = await inScope(scopeA, async (tx) => {
      await tx.insert(securityAlerts).values({ copropertyId: DEV_COPROPERTY_A, kind: "panic", raisedByUserId: DEV_USER_ALPHA });
      return tx.select().from(securityAlerts);
    });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.copropertyId === DEV_COPROPERTY_A)).toBe(true);
  });

  test("tenant B never reads tenant A's alerts, even in the same transaction", async () => {
    const seenByB = await inScope(scopeA, async (tx) => {
      await tx.insert(securityAlerts).values({ copropertyId: DEV_COPROPERTY_A, kind: "panic", raisedByUserId: DEV_USER_ALPHA });
      await enterTenantContext(tx, scopeB);
      return tx.select().from(securityAlerts);
    });
    expect(seenByB.some((r) => r.copropertyId === DEV_COPROPERTY_A)).toBe(false);
  });

  test("tenant B cannot insert an alert that names tenant A", async () => {
    await expect(
      inScope(scopeB, async (tx) => {
        await tx.insert(securityAlerts).values({ copropertyId: DEV_COPROPERTY_A, kind: "panic", raisedByUserId: DEV_USER_ALPHA });
      }),
    ).rejects.toThrow();
  });
});
