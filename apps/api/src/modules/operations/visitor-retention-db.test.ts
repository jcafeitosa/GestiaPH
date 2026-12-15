// Walk-in retention (RN-9, D-7) and the bitácora guard on visitor_log (RN-4) on Postgres. Needs TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { randomUUID } from "node:crypto";
import { units, visitorLog, visits } from "../../db/schema.ts";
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
import { createPreAuthorization, openWalkInDocumentNumber, purgeExpiredVisitorDocuments, registerWalkIn } from "./porteria-store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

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

/** A walk-in checked in `inDays` days ago and never checked out (CISO review P1-2). */
async function neverCheckedOutWalkIn(inDays: number): Promise<string> {
  const { row } = await registerWalkIn(ctxA, {
    visitorName: "Sin salida",
    documentType: "CC",
    documentNumber: DOC,
    clientEventId: null,
    now: new Date(Date.now() - inDays * DAY),
  });
  return row.id;
}

/** A pre-authorized visit of unit `unitId` that entered `inDays` ago and left `outDays` ago. */
async function visitLeftAgo(unitId: string, inDays: number, outDays: number | null): Promise<string> {
  const created = await createPreAuthorization(ctxA, {
    unitId,
    visitorName: "Visita Pre",
    validFrom: new Date(Date.now() - (inDays + 1) * DAY),
    validTo: new Date(Date.now() - inDays * DAY + DAY),
    clientEventId: null,
    hostUserId: DEV_USER_DELTA,
  });
  if (!created.ok) throw new Error("visit not created");
  await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx
      .update(visits)
      .set({
        status: outDays === null ? "checked_in" : "checked_out",
        checkedInAt: new Date(Date.now() - inDays * DAY),
        checkedOutAt: outDays === null ? null : new Date(Date.now() - outDays * DAY),
      })
      .where(sql`${visits.id} = ${created.visit.id}`),
  );
  return created.visit.id;
}

async function freshUnit(): Promise<string> {
  const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx
      .insert(units)
      .values({
        copropertyId: DEV_COPROPERTY_A,
        countryCode: "CO",
        unitCode: `R-${randomUUID().slice(0, 8)}`,
        unitType: "apartamento",
        kindCode: "apartamento",
      })
      .returning({ id: units.id }),
  );
  if (!row) throw new Error("unit not created");
  return row.id;
}

describe("retention purge, CISO review P1-1 and P1-2", () => {
  test("a walk-in with no check-out is purged 24 h after retention from its check-in (P1-2)", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const old = await neverCheckedOutWalkIn(100 + 2);
    const recent = await neverCheckedOutWalkIn(50);
    await purgeExpiredVisitorDocuments(ctxA, 90);
    const [oldRow] = await withTenantContext(ctxA, (tx) => tx.select().from(visitorLog).where(eq(visitorLog.id, old)));
    const [recentRow] = await withTenantContext(ctxA, (tx) => tx.select().from(visitorLog).where(eq(visitorLog.id, recent)));
    expect(oldRow?.purgedAt).toBeInstanceOf(Date);
    expect(oldRow?.visitorName).toBeNull();
    expect(recentRow?.purgedAt).toBeNull();
  });

  test("a walk-in between retention and retention + 24 h without check-out is not yet purged", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const id = await neverCheckedOutWalkIn(90 + 0.5);
    await purgeExpiredVisitorDocuments(ctxA, 90);
    const [row] = await withTenantContext(ctxA, (tx) => tx.select().from(visitorLog).where(eq(visitorLog.id, id)));
    expect(row?.purgedAt).toBeNull();
  });

  test("a purged walk-in takes no check-out afterwards (guard)", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const id = await neverCheckedOutWalkIn(200);
    await purgeExpiredVisitorDocuments(ctxA, 90);
    await expectError(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.update(visitorLog).set({ checkedOutAt: new Date() }).where(eq(visitorLog.id, id))),
      /append-only/,
    );
  });

  test("a pre-authorized visit's name is anonymised after retention; the visit row stays", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const unitId = await freshUnit();
    const gone = await visitLeftAgo(unitId, 150, 120);
    const kept = await visitLeftAgo(unitId, 30, 20);
    // Never entered: a planned pre-authorization whose window ended more than the retention ago.
    const never = await createPreAuthorization(ctxA, {
      unitId,
      visitorName: "Nunca llegó",
      validFrom: new Date(Date.now() - 130 * DAY),
      validTo: new Date(Date.now() - 120 * DAY),
      clientEventId: null,
      hostUserId: DEV_USER_DELTA,
    });
    if (!never.ok) throw new Error("visit not created");
    await purgeExpiredVisitorDocuments(ctxA, 90);
    const rows = await withTenantContext(ctxA, (tx) =>
      tx.select().from(visits).where(sql`${visits.id} in (${gone}, ${kept}, ${never.visit.id})`),
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    expect(byId.get(gone)?.visitorName).toBeNull();
    expect(byId.get(gone)?.purgedAt).toBeInstanceOf(Date);
    expect(byId.get(gone)?.unitId).toBe(unitId);
    expect(byId.get(kept)?.visitorName).toBe("Visita Pre");
    expect(byId.get(never.visit.id)?.visitorName).toBeNull();
  });

  test("the purge returns the rows anonymised in both tables", async () => {
    resetDevTenantStore();
    await resetOperationsFixtures();
    const unitId = await freshUnit();
    await visitLeftAgo(unitId, 150, 120);
    await neverCheckedOutWalkIn(200);
    expect(await purgeExpiredVisitorDocuments(ctxA, 90)).toBeGreaterThanOrEqual(2);
  });
});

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
