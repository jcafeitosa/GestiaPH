// G-LK-REC (M65 §3): recording consent is tenant-isolated and cannot be written for another coproperty.
// Needs TEST_DATABASE_URL (same setup as the G-TENANT suite). Runs in the CI "Tenant RLS (Postgres)" job.
import { beforeAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { db } from "../db/client.ts";
import { recordingConsents } from "../db/schema.ts";
import { user } from "../db/auth-schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../tenant/dev-store.ts";
import { enterTenantContext, enterUserContext, type DbTx } from "../tenant/rls.ts";
import { buildRoomName } from "./rooms.ts";
import { ensureDevMemberships, ownerInsertManagementCompanies, ownerInsertCoproperties } from "../tenant/owner-write.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const scopeA = { userId: DEV_USER_ALPHA, copropertyId: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };
const scopeB = { userId: DEV_USER_ALPHA, copropertyId: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };
const ROLLBACK = Symbol("rollback");
const ROOM_A = buildRoomName({
  copropertyId: DEV_COPROPERTY_A,
  kind: "assembly",
  resourceId: "44444444-4444-4444-8444-444444444444",
});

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

describe.skipIf(!DB_TESTS)("G-LK-REC: recording consent isolation", () => {
  beforeAll(async () => {
    // The dev ids are not seeded on every database, and recording_consent has foreign keys to user and coproperties.
    const now = new Date();
    await db
      .insert(user)
      .values({ id: DEV_USER_ALPHA, name: "G-LK-REC", email: `${DEV_USER_ALPHA}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
      .onConflictDoNothing();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "G-LK-REC test" });
    await ownerInsertCoproperties([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "B", countryCode: "CO" },
      ]);
    // RF-166: recording_consent.user_id now FKs to memberships.
    await ensureDevMemberships();
  });

  test("a consent written under tenant A is visible to A", async () => {
    const seen = await inScope(scopeA, async (tx) => {
      await tx
        .insert(recordingConsents)
        .values({ copropertyId: DEV_COPROPERTY_A, room: ROOM_A, userId: DEV_USER_ALPHA, noticeVersion: "test" });
      return tx.select().from(recordingConsents).where(eq(recordingConsents.room, ROOM_A));
    });
    expect(seen.length).toBe(1);
  });

  test("tenant B never reads tenant A's consent for the same room", async () => {
    // Insert as A, then switch the same transaction to B: RLS must hide A's row from B's next statement.
    const seenByB = await inScope(scopeA, async (tx) => {
      await tx
        .insert(recordingConsents)
        .values({ copropertyId: DEV_COPROPERTY_A, room: ROOM_A, userId: DEV_USER_ALPHA, noticeVersion: "test" });
      await enterTenantContext(tx, scopeB);
      return tx.select().from(recordingConsents).where(eq(recordingConsents.room, ROOM_A));
    });
    expect(seenByB).toEqual([]);
  });

  test("tenant B cannot write a consent that names coproperty A", async () => {
    await expect(
      inScope(scopeB, (tx) =>
        tx
          .insert(recordingConsents)
          .values({ copropertyId: DEV_COPROPERTY_A, room: ROOM_A, userId: DEV_USER_ALPHA, noticeVersion: "test" }),
      ),
    ).rejects.toThrow();
  });
});
