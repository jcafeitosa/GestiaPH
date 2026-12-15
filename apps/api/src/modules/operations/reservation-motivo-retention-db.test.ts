// M7 motivo retention (#868, M7 Q-5) on Postgres: the purge anonymizes the on-behalf motivo text
// 12 months after the reservation ends (migration 0143), leaves recent and future reservations and
// other tenants untouched, honours the unit-scoped titular suppression path, and the guard trigger
// refuses motivo writes outside the purge. Runs only when TEST_DATABASE_URL is set.
import { beforeEach, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { commonArea, reservation, units } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
} from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import { purgeExpiredReservationMotivos } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const D = 24 * 60 * 60 * 1000;

const ctxA: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.ADMIN_PH],
};
const ctxB: TenantContext = { ...ctxA, copropertyId: DEV_COPROPERTY_B };

const MOTIVO = "Reserva pedida por el titular por teléfono";

async function expectError(run: () => unknown, pattern: RegExp) {
  const err = await Promise.resolve()
    .then(() => run())
    .then(
      () => null,
      (e: unknown) => e,
    );
  expect(err).not.toBeNull();
  expect(`${String(err)} ${String((err as Error).cause ?? "")}`).toMatch(pattern);
}

/** One cancelled reservation row with a motivo, ended `endedDaysAgo` days ago (negative: future end).
 * Cancelled so the no-overlap EXCLUDE never fires against seed rows; the purge keys on ends_at only.
 * Tenant B is seeded minimally here (coproperty, area, one unit with its own id) because the fixture
 * reset only seeds tenant A and the unit ids are unique across tenants. */
const B_UNIT_ID = "c0000000-0000-4000-8000-000000009001";
async function reservationWithMotivo(
  endedDaysAgo: number,
  unitKey: keyof typeof SEED_UNITS = "2001",
  copropertyId = DEV_COPROPERTY_A,
) {
  const unitId = copropertyId === DEV_COPROPERTY_B ? B_UNIT_ID : SEED_UNITS[unitKey];
  if (copropertyId === DEV_COPROPERTY_B) {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administración de desarrollo" });
    await ownerInsertCoproperties({
      id: DEV_COPROPERTY_B,
      managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
      displayName: "Conjunto de desarrollo B",
      countryCode: "CO",
    });
  }
  const endsAt = new Date(Date.now() - endedDaysAgo * D);
  await ownerTx(copropertyId, async (tx) => {
    await tx
      .insert(commonArea)
      .values({ id: "area-salon", copropertyId, name: "Salón comunal", maxOccupancy: 40, approvalMode: "manual" })
      .onConflictDoNothing();
    await tx
      .insert(units)
      .values({
        id: unitId,
        copropertyId,
        countryCode: "CO",
        unitCode: `OPS-${unitKey}`,
        unitType: "apartamento",
        kindCode: "apartamento",
      })
      .onConflictDoNothing();
  });
  const [row] = await ownerTx(copropertyId, (tx) =>
    tx
      .insert(reservation)
      .values({
        copropertyId,
        areaId: "area-salon",
        unitId,
        bookedByUserId: DEV_USER_ALPHA,
        startsAt: new Date(endsAt.getTime() - 2 * 60 * 60 * 1000),
        endsAt,
        guestCount: 2,
        status: "cancelled",
        motivo: MOTIVO,
      })
      .returning({ id: reservation.id }),
  );
  if (!row) throw new Error("reservation not created");
  return row.id;
}

async function storedRow(id: string, copropertyId = DEV_COPROPERTY_A) {
  const rows = await ownerTx(copropertyId, (tx) =>
    tx.select().from(reservation).where(eq(reservation.id, id)),
  );
  return rows[0];
}

describe.skipIf(!DB_TESTS)("M7 motivo retention purge (#868)", () => {
  beforeEach(resetOperationsFixtures);

  test("an ended reservation past 365 days is anonymized; the row stays; a second purge is a no-op", async () => {
    const old = await reservationWithMotivo(400);
    const recent = await reservationWithMotivo(10);

    const purged = await purgeExpiredReservationMotivos(ctxA);
    expect(purged).toBeGreaterThanOrEqual(1);

    const oldRow = await storedRow(old);
    expect(oldRow?.motivo).toBeNull();
    expect(oldRow?.motivoPurgedAt).not.toBeNull();
    expect(oldRow?.status).toBe("cancelled");
    expect(oldRow?.startsAt).toBeDefined();

    const recentRow = await storedRow(recent);
    expect(recentRow?.motivo).toBe(MOTIVO);
    expect(recentRow?.motivoPurgedAt).toBeNull();

    expect(await purgeExpiredReservationMotivos(ctxA)).toBe(0);
  });

  test("a reservation that has not ended is never purged, retention or unit scoped", async () => {
    const future = await reservationWithMotivo(-10);
    await purgeExpiredReservationMotivos(ctxA, 30);
    await purgeExpiredReservationMotivos(ctxA, 30, SEED_UNITS["2001"]);
    const row = await storedRow(future);
    expect(row?.motivo).toBe(MOTIVO);
    expect(row?.motivoPurgedAt).toBeNull();
  });

  test("the purge is tenant scoped: tenant A cannot anonymize tenant B rows", async () => {
    const inB = await reservationWithMotivo(400, "2001", DEV_COPROPERTY_B);
    await purgeExpiredReservationMotivos(ctxA);
    expect((await storedRow(inB, DEV_COPROPERTY_B))?.motivo).toBe(MOTIVO);

    await purgeExpiredReservationMotivos(ctxB);
    expect((await storedRow(inB, DEV_COPROPERTY_B))?.motivo).toBeNull();
  });

  test("unit scoped purge anonymizes that unit's ended reservations ahead of the calendar", async () => {
    const mine = await reservationWithMotivo(10, "2001");
    const other = await reservationWithMotivo(10, "2002");

    const purged = await purgeExpiredReservationMotivos(ctxA, 365, SEED_UNITS["2001"]);
    expect(purged).toBeGreaterThanOrEqual(1);
    expect((await storedRow(mine))?.motivo).toBeNull();
    expect((await storedRow(mine))?.motivoPurgedAt).not.toBeNull();
    expect((await storedRow(other))?.motivo).toBe(MOTIVO);
  });

  test("retention outside 30 days to 5 years is refused; a foreign coproperty argument is refused", async () => {
    await reservationWithMotivo(400);
    await expectError(() => purgeExpiredReservationMotivos(ctxA, 10), /between 30 and 1825/);
    await expectError(() => purgeExpiredReservationMotivos(ctxA, 2000), /between 30 and 1825/);
    await expectError(
      () =>
        withTenantContext(ctxA, (tx) =>
          tx.execute(sql`select reservation_motivo_purge_expired(${DEV_COPROPERTY_B}::uuid)`),
        ),
      /does not match the tenant context/,
    );
  });

  test("the guard refuses motivo writes outside the purge but allows status changes", async () => {
    const id = await reservationWithMotivo(400);
    await expectError(
      () =>
        ownerTx(DEV_COPROPERTY_A, (tx) =>
          tx.update(reservation).set({ motivo: "texto cambiado" }).where(eq(reservation.id, id)),
        ),
      /purge-only/,
    );
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.update(reservation).set({ status: "rejected" }).where(eq(reservation.id, id)),
    );
    const row = await storedRow(id);
    expect(row?.status).toBe("rejected");
    expect(row?.motivo).toBe(MOTIVO);
  });
});
