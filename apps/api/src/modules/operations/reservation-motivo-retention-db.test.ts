// Motivo retention and titular suppression (Q-5/#868, Ley 1581) on Postgres. Needs TEST_DATABASE_URL.
import { beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { reservation } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { SEED_UNITS, resetOperationsFixtures } from "./fixture-store.ts";
import { eraseReservationMotivo, purgeExpiredReservationMotivos } from "./store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const DAY = 86_400_000;
const HOUR = 3_600_000;
const ctxA: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.ADMIN_PH],
};
const ctxB: TenantContext = { ...ctxA, copropertyId: DEV_COPROPERTY_B };
const MOTIVO = "Reserva solicitada por el titular por teléfono";

/** Inserts a reservation with a motivo ending `daysFromNow` days from today (negative is past). */
async function insertWithMotivo(id: string, daysFromNow: number, motivo: string | null = MOTIVO) {
  const endsAt = new Date(Date.now() + daysFromNow * DAY);
  const startsAt = new Date(endsAt.getTime() - 2 * HOUR);
  await withTenantContext(ctxA, (tx) =>
    tx.insert(reservation).values({
      id,
      copropertyId: DEV_COPROPERTY_A,
      areaId: "area-salon",
      unitId: SEED_UNITS["1204"],
      bookedByUserId: DEV_USER_ALPHA,
      startsAt,
      endsAt,
      guestCount: 4,
      status: "cancelled",
      motivo,
    }),
  );
  return id;
}

async function readMotivo(id: string) {
  const rows = await withTenantContext(ctxA, (tx) =>
    tx.select().from(reservation).where(eq(reservation.id, id)),
  );
  return rows[0] ?? null;
}

describe.skipIf(!enabled)("Q-5/#868: motivo retention purge and titular suppression on Postgres", () => {
  beforeEach(async () => {
    await resetOperationsFixtures();
  });

  test("purge anonymises motivos ended over 12 months ago and keeps the row", async () => {
    const oldId = await insertWithMotivo("res-868-old", -400);
    const recentId = await insertWithMotivo("res-868-recent", -30);
    const futureId = await insertWithMotivo("res-868-future", 5);
    expect(await purgeExpiredReservationMotivos(ctxA)).toBe(1);
    const oldRow = await readMotivo(oldId);
    expect(oldRow?.motivo).toBeNull();
    expect(oldRow?.motivoPurgedAt).not.toBeNull();
    expect((await readMotivo(recentId))?.motivo).toBe(MOTIVO);
    expect((await readMotivo(futureId))?.motivo).toBe(MOTIVO);
    expect(await purgeExpiredReservationMotivos(ctxA)).toBe(0);
  });

  test("purge of another tenant never touches this tenant rows", async () => {
    const oldId = await insertWithMotivo("res-868-tenant", -400);
    expect(await purgeExpiredReservationMotivos(ctxB)).toBe(0);
    expect((await readMotivo(oldId))?.motivo).toBe(MOTIVO);
  });

  test("a purged marker with the motivo still present violates the check constraint", async () => {
    const id = await insertWithMotivo("res-868-check", -400);
    const attempt = ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.update(reservation).set({ motivoPurgedAt: new Date() }).where(eq(reservation.id, id)),
    );
    await expect(attempt).rejects.toThrow();
    expect((await readMotivo(id))?.motivo).toBe(MOTIVO);
  });

  test("titular suppression erases an ended reservation motivo inside the retention window", async () => {
    const id = await insertWithMotivo("res-868-erase", -5);
    expect(await eraseReservationMotivo(ctxA, id)).toEqual({ ok: true, alreadyPurged: false });
    const row = await readMotivo(id);
    expect(row?.motivo).toBeNull();
    expect(row?.motivoPurgedAt).not.toBeNull();
    expect(await eraseReservationMotivo(ctxA, id)).toEqual({ ok: true, alreadyPurged: true });
  });

  test("suppression refuses a reservation that has not ended and keeps its motivo", async () => {
    const id = await insertWithMotivo("res-868-live", 5);
    expect(await eraseReservationMotivo(ctxA, id)).toEqual({ ok: false, code: "reservation_not_ended" });
    expect((await readMotivo(id))?.motivo).toBe(MOTIVO);
  });

  test("suppression answers motivo_absent without motivo and not_found for unknown ids", async () => {
    const ownId = await insertWithMotivo("res-868-plain", -5, null);
    expect(await eraseReservationMotivo(ctxA, ownId)).toEqual({ ok: false, code: "motivo_absent" });
    expect(await eraseReservationMotivo(ctxA, "res-868-missing")).toEqual({ ok: false, code: "not_found" });
  });
});