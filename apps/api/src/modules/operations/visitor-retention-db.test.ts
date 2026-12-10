// Walk-in retention (RN-9, D-7) and the bitácora guard on visitor_log (RN-4) on Postgres. Needs TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { visitorLog } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_DELTA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { openWalkInDocumentNumber, purgeExpiredVisitorDocuments, registerWalkIn } from "./porteria-store.ts";
import { resetOperationsFixtures } from "./store.ts";

const DAY = 86_400_000;
const DOC = "1020304050";
const ctxA: TenantContext = {
  userId: DEV_USER_DELTA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.PORTERIA],
};
const ctxB: TenantContext = { ...ctxA, copropertyId: DEV_COPROPERTY_B };

async function expectError(run: Promise<unknown>, pattern: RegExp): Promise<void> {
  const err = await run.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).not.toBeNull();
  expect(`${String(err)} ${String((err as Error).cause ?? "")}`).toMatch(pattern);
}

/** A walk-in checked in `inDays` days ago and checked out `outDays` days ago (both in the past). */
async function checkedOutWalkIn(inDays: number, outDays: number): Promise<string> {
  const { row } = await registerWalkIn(ctxA, {
    visitorName: "Retención Prueba",
    documentType: "CC",
    documentNumber: DOC,
    clientEventId: null,
    now: new Date(Date.now() - inDays * DAY),
  });
  await withTenantContext(ctxA, (tx) =>
    tx.update(visitorLog).set({ checkedOutAt: new Date(Date.now() - outDays * DAY) }).where(eq(visitorLog.id, row.id)),
  );
  return row.id;
}

describe("retention purge (default 90 days after check-out)", () => {
  test("a walk-in checked out 100 days ago is anonymised; the row stays and the number is gone", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const id = await checkedOutWalkIn(200, 100);
    expect(await openWalkInDocumentNumber(ctxA, id)).toBe(DOC);

    const purged = await purgeExpiredVisitorDocuments(ctxA, 90);
    expect(purged).toBeGreaterThanOrEqual(1);

    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(visitorLog).where(eq(visitorLog.id, id)));
    expect(row).toMatchObject({ visitorName: null, documentType: null, documentNumberEnc: null, documentBlindIndex: null });
    expect(row?.purgedAt).toBeInstanceOf(Date);
    expect(row?.checkedOutAt).toBeInstanceOf(Date);
    expect(await openWalkInDocumentNumber(ctxA, id)).toBeNull();
  });

  test("a walk-in checked out 10 days ago is not purged by the 90-day rule", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const id = await checkedOutWalkIn(20, 10);
    await purgeExpiredVisitorDocuments(ctxA, 90);
    expect(await openWalkInDocumentNumber(ctxA, id)).toBe(DOC);
  });

  test("the retention is bounded to 30 to 180 days in the database, not only in code", async () => {
    await expectError(purgeExpiredVisitorDocuments(ctxA, 10), /between 30 and 180/);
    await expectError(purgeExpiredVisitorDocuments(ctxA, 365), /between 30 and 180/);
  });

  test("the purge of coproperty A cannot run under B's tenant context", async () => {
    await expectError(
      withTenantContext(ctxB, (tx) => tx.execute(sql`select visitor_log_purge_expired(${DEV_COPROPERTY_A}::uuid)`)),
      /does not match the tenant context/,
    );
  });
});

describe("visitor_log guard: append-only, check-out once (RN-4)", () => {
  test("the app role cannot change a visitor's name or delete the row", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const id = await checkedOutWalkIn(5, 1);
    await expectError(
      withTenantContext(ctxA, (tx) => tx.update(visitorLog).set({ visitorName: "Cambio" }).where(eq(visitorLog.id, id))),
      /permission denied/i,
    );
    await expectError(withTenantContext(ctxA, (tx) => tx.delete(visitorLog).where(eq(visitorLog.id, id))), /permission denied/i);
  });

  test("check-out can be set once; a second check-out is refused even for the app role", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const { row } = await registerWalkIn(ctxA, {
      visitorName: "Salida",
      documentType: "CC",
      documentNumber: DOC,
      clientEventId: null,
      now: new Date(Date.now() - 2 * 3_600_000),
    });
    await withTenantContext(ctxA, (tx) =>
      tx.update(visitorLog).set({ checkedOutAt: new Date(Date.now() - 3_600_000) }).where(eq(visitorLog.id, row.id)),
    );
    await expectError(
      withTenantContext(ctxA, (tx) =>
        tx.update(visitorLog).set({ checkedOutAt: new Date() }).where(eq(visitorLog.id, row.id)),
      ),
      /append-only/,
    );
  });

  test("even the table owner cannot delete a walk-in or rename it outside the purge", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const { row } = await registerWalkIn(ctxA, { visitorName: "Dueño", documentType: "CC", documentNumber: DOC, clientEventId: null });
    await expectError(ownerTx(DEV_COPROPERTY_A, (tx) => tx.delete(visitorLog).where(eq(visitorLog.id, row.id))), /append-only/);
    await expectError(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.update(visitorLog).set({ visitorName: "Otro" }).where(eq(visitorLog.id, row.id))),
      /append-only/,
    );
  });
});
