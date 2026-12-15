// visitor_log as the app role sees it: append-only (RN-4) and cross-tenant (B cannot change A's rows). Migration 0124
// grants gestiaph_app INSERT, and UPDATE on checked_out_at only, so visitor_name and DELETE stay denied.
// Needs TEST_DATABASE_URL.
import { beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { visitorLog } from "../../db/schema.ts";
import { db } from "../../db/client.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_DELTA } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";
import { listVisitors } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_DELTA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.PORTERIA],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);
const ROW_ID = "vis-tenant-probe";

/** Drizzle wraps the driver error; the SQLSTATE text ("permission denied") is in the cause. */
async function expectPermissionDenied(run: Promise<unknown>): Promise<void> {
  const err = await run.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).not.toBeNull();
  expect(`${String(err)} ${String((err as Error).cause ?? "")}`).toMatch(/permission denied/i);
}

async function seedRowUnderA(): Promise<void> {
  await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx.insert(visitorLog).values({
      id: ROW_ID,
      copropertyId: DEV_COPROPERTY_A,
      visitorName: "Original A",
      checkedInAt: new Date(Date.now() - 3_600_000),
    }).onConflictDoNothing(),
  );
}

describe.skipIf(!DB_TESTS)("visitor_log: app role is append-only and tenant-scoped", () => {
  beforeEach(async () => {
    await resetOperationsFixtures();
    await seedRowUnderA();
  });

  test("gestiaph_app has no UPDATE or DELETE privilege on visitor_log (RN-4)", async () => {
    const [row] = await db.execute<{ upd: boolean; del: boolean }>(sql`
      select has_table_privilege('gestiaph_app', 'visitor_log', 'UPDATE') as upd,
             has_table_privilege('gestiaph_app', 'visitor_log', 'DELETE') as del
    `);
    expect(row).toEqual({ upd: false, del: false });
  });

  test("coproperty B cannot change A's visitor row", async () => {
    await expectPermissionDenied(
      withTenantContext(ctxB, (tx) =>
        tx.update(visitorLog).set({ visitorName: "Hijacked" }).where(eq(visitorLog.id, ROW_ID)),
      ),
    );
    const listedForA = await listVisitors(ctxA);
    expect(listedForA.find((v) => v.id === ROW_ID)?.visitor_name).toBe("Original A");
  });

  test("coproperty B cannot delete A's visitor row", async () => {
    await expectPermissionDenied(withTenantContext(ctxB, (tx) => tx.delete(visitorLog).where(eq(visitorLog.id, ROW_ID))));
    expect((await listVisitors(ctxA)).map((v) => v.id)).toContain(ROW_ID);
  });

  test("a row cannot be read by B through a raw select filtered by id", async () => {
    const rows = await withTenantContext(ctxB, (tx) =>
      tx.execute(sql`select id from visitor_log where id = ${ROW_ID}`),
    );
    expect(rows).toHaveLength(0);
  });
});
