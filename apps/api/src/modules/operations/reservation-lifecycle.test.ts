// M7 reservation lifecycle against Postgres: policy rules wired into the store, approve/reject/cancel,
// and cross-tenant isolation of the transitions. Runs only when TEST_DATABASE_URL is set.
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { eventStore, reservation } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { eq } from "drizzle-orm";
import { linkResidentToUnit, unlinkResidentFixture } from "./resident-fixture.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { createReservation, listReservations, transitionReservation } from "./store.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import { listReservationsForUnits } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const H = 3_600_000;
const D = 24 * H;

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const residentCtx: TenantContext = {
  userId: DEV_USER_ZETA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.RESIDENTE],
};
const ctxB = ctxFor(DEV_COPROPERTY_B);

const slot = (days: number, hours = 2) => ({
  starts_at: new Date(Date.now() + days * D).toISOString(),
  ends_at: new Date(Date.now() + days * D + hours * H).toISOString(),
});

describe.skipIf(!DB_TESTS)("M7 rules wired into createReservation", () => {
  beforeEach(resetOperationsFixtures);

  test("a reservation under 24 h ahead answers too_soon", async () => {
    const r = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(0.5), guest_count: 2 });
    expect(r).toEqual({ ok: false, code: "too_soon" });
  });

  test("a reservation over 90 days ahead answers too_far", async () => {
    const r = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(100), guest_count: 2 });
    expect(r).toEqual({ ok: false, code: "too_far" });
  });

  test("a reservation longer than 4 h answers too_long", async () => {
    const r = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(10, 5), guest_count: 2 });
    expect(r).toEqual({ ok: false, code: "too_long" });
  });

  test("a unit cannot hold a third active reservation", async () => {
    for (const day of [10, 11]) {
      const ok = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(day), guest_count: 2 });
      expect(ok.ok).toBe(true);
    }
    const third = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(12), guest_count: 2 });
    expect(third).toEqual({ ok: false, code: "active_limit" });
  });

  test("a cancelled reservation frees one of the unit's active slots", async () => {
    const first = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(10), guest_count: 2 });
    await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(11), guest_count: 2 });
    if (!first.ok) throw new Error("setup failed");
    expect((await transitionReservation(ctxA, first.reservation.id, "cancelled", "admin")).ok).toBe(true);
    const third = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(12), guest_count: 2 });
    expect(third.ok).toBe(true);
  });

  test("the limit is per unit, not per coproperty", async () => {
    for (const day of [10, 11]) {
      await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(day), guest_count: 2 });
    }
    const other = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2002"], ...slot(12), guest_count: 2 });
    expect(other.ok).toBe(true);
  });
});

describe.skipIf(!DB_TESTS)("M7 approve, reject and cancel", () => {
  beforeEach(resetOperationsFixtures);

  async function pending(): Promise<string> {
    const r = await createReservation(ctxA, { area_id: "area-salon", unit_id: SEED_UNITS["2001"], ...slot(10), guest_count: 5 });
    if (!r.ok) throw new Error(`setup failed: ${r.code}`);
    expect(r.reservation.status).toBe("pending");
    return r.reservation.id;
  }

  test("admin approves a pending reservation", async () => {
    const id = await pending();
    const r = await transitionReservation(ctxA, id, "confirmed", "admin");
    expect(r.ok && r.reservation.status).toBe("confirmed");
  });

  test("admin rejects a pending reservation and the slot becomes free again", async () => {
    const id = await pending();
    expect((await transitionReservation(ctxA, id, "rejected", "admin")).ok).toBe(true);
    const again = await createReservation(ctxA, { area_id: "area-salon", unit_id: SEED_UNITS["2001"], ...slot(10), guest_count: 5 });
    expect(again.ok).toBe(true);
  });

  test("a rejected reservation cannot be confirmed later", async () => {
    const id = await pending();
    await transitionReservation(ctxA, id, "rejected", "admin");
    expect(await transitionReservation(ctxA, id, "confirmed", "admin")).toEqual({ ok: false, code: "invalid_transition" });
  });

  test("a non-admin actor cannot confirm", async () => {
    const id = await pending();
    expect(await transitionReservation(ctxA, id, "confirmed", "holder")).toEqual({ ok: false, code: "forbidden" });
  });

  test("an unknown id answers not_found", async () => {
    expect(await transitionReservation(ctxA, "res-does-not-exist", "confirmed", "admin")).toEqual({ ok: false, code: "not_found" });
  });

  test("cross-tenant: coproperty B cannot approve, reject or cancel A's reservation", async () => {
    const id = await pending();
    for (const to of ["confirmed", "rejected", "cancelled"] as const) {
      expect(await transitionReservation(ctxB, id, to, "admin")).toEqual({ ok: false, code: "not_found" });
    }
    const [row] = (await listReservations(ctxA)).items.filter((x) => x.id === id);
    expect(row?.status).toBe("pending");
  });
});

describe.skipIf(!DB_TESTS)("M7 overlap backstop (EXCLUDE, migration 0055)", () => {
  beforeEach(resetOperationsFixtures);

  test("two parallel createReservation calls for one slot: exactly one wins, the other answers overlap", async () => {
    const attempts = [1, 2].map(() =>
      createReservation(ctxA, { area_id: "area-salon", unit_id: SEED_UNITS["2001"], ...slot(10), guest_count: 5 }),
    );
    const results = await Promise.all(attempts);
    expect(results.filter((r) => r.ok).length).toBe(1);
    expect(results.filter((r) => !r.ok && r.code === "overlap").length).toBe(1);
  });

  test("the constraint itself rejects a concurrent overlapping insert that skips the advisory lock (SQLSTATE 23P01)", async () => {
    const start = new Date(Date.now() + 80 * D);
    const end = new Date(start.getTime() + 2 * H);
    const insertRaw = (unit: string) =>
      withTenantContext(ctxA, (tx) =>
        tx.insert(reservation).values({
          copropertyId: DEV_COPROPERTY_A,
          areaId: "area-salon",
          unitId: unit,
          startsAt: start,
          endsAt: end,
          guestCount: 2,
          status: "pending",
        }),
      );
    const settled = await Promise.allSettled([insertRaw(SEED_UNITS["2001"]), insertRaw(SEED_UNITS["2002"])]);
    const fulfilled = settled.filter((r) => r.status === "fulfilled");
    const rejected = settled.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    const err = rejected[0]?.reason as { errno?: string; cause?: { errno?: string } } | undefined;
    // The loser of a true race is either refused by the EXCLUDE constraint (23P01) or, when both transactions hold locks
    // the other needs, aborted as a deadlock (40P01). Both mean the database refused the overlap; the assertions above
    // already require exactly one commit.
    expect(["23P01", "40P01"]).toContain(err?.errno ?? err?.cause?.errno ?? "");
  });

  test("a rejected reservation does not block the slot (the constraint covers pending and confirmed only)", async () => {
    const id = (await createReservation(ctxA, { area_id: "area-salon", unit_id: SEED_UNITS["2001"], ...slot(10), guest_count: 5 }));
    if (!id.ok) throw new Error("setup failed");
    await transitionReservation(ctxA, id.reservation.id, "rejected", "admin");
    const again = await createReservation(ctxA, { area_id: "area-salon", unit_id: SEED_UNITS["2002"], ...slot(10), guest_count: 5 });
    expect(again.ok).toBe(true);
  });
});

describe.skipIf(!DB_TESTS)("M7 holder cancel, unit checks and events", () => {
  beforeEach(async () => {
    await resetOperationsFixtures();
    // ZETA (residente) is linked to unit 2001 through person.user_id and an active unit_membership (M1 link).
    await linkResidentToUnit(DEV_USER_ZETA, SEED_UNITS["2001"]);
  });

  test("the holder of the unit cancels; a holder of another unit is forbidden", async () => {
    const own = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(10), guest_count: 2 });
    const other = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2002"], ...slot(11), guest_count: 2 });
    if (!own.ok || !other.ok) throw new Error("setup failed");
    expect(await transitionReservation(residentCtx, other.reservation.id, "cancelled", "holder")).toEqual({ ok: false, code: "forbidden" });
    const ok = await transitionReservation(residentCtx, own.reservation.id, "cancelled", "holder");
    expect(ok.ok && ok.reservation.status).toBe("cancelled");
  });

  test("the holder cannot approve even their own reservation", async () => {
    const own = await createReservation(ctxA, { area_id: "area-salon", unit_id: SEED_UNITS["2001"], ...slot(10), guest_count: 2 });
    if (!own.ok) throw new Error("setup failed");
    expect(await transitionReservation(residentCtx, own.reservation.id, "confirmed", "holder")).toEqual({ ok: false, code: "forbidden" });
  });

  test("the resident list returns only the reservations of the units the resident holds", async () => {
    await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(10), guest_count: 2 });
    await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2002"], ...slot(11), guest_count: 2 });
    const mine = (await listReservationsForUnits(residentCtx, [SEED_UNITS["2001"]])).items;
    expect(mine.length).toBe(1);
    expect(mine.every((r) => r.unit_id === SEED_UNITS["2001"])).toBe(true);
    expect(await listReservationsForUnits(residentCtx, [])).toEqual({ items: [], next_cursor: null });
  });

  test("an unknown unit answers unknown_unit", async () => {
    const r = await createReservation(ctxA, { area_id: "area-bbq", unit_id: "c0000000-0000-4000-8000-00000000ffff", ...slot(10), guest_count: 2 });
    expect(r).toEqual({ ok: false, code: "unknown_unit" });
  });

  test("confirmed and cancelled append booking events to the reservation stream", async () => {
    const r = await createReservation(ctxA, { area_id: "area-bbq", unit_id: SEED_UNITS["2001"], ...slot(10), guest_count: 2 });
    if (!r.ok) throw new Error("setup failed");
    await transitionReservation(ctxA, r.reservation.id, "cancelled", "admin");
    // event_store is not reset between tests and reservation ids restart: keep only events of this booking (its startsAt is unique).
    const rows = (
      await ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx.select().from(eventStore).where(eq(eventStore.streamId, `reservation:${r.reservation.id}`)).orderBy(eventStore.streamVersion),
      )
    ).filter((x) => (x.payload as { startsAt?: string }).startsAt === r.reservation.starts_at);
    expect(rows.map((x) => x.type)).toEqual(["reservation.booking.created.v1", "reservation.booking.confirmed.v1", "reservation.booking.cancelled.v1"]);
    const payload = rows[2]?.payload as Record<string, unknown>;
    expect(payload).toMatchObject({ reservationId: r.reservation.id, commonAreaId: "area-bbq", unitId: SEED_UNITS["2001"], maxOccupancy: 12 });
    expect(String(payload.startsAt)).toMatch(/Z$/);
  });
});

describe.skipIf(!DB_TESTS)("M7 routes", () => {
  const app = createApp();
  const post = (path: string) =>
    app.handle(
      new Request(`http://localhost${path}`, {
        method: "POST",
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": DEV_USER_ZETA },
      }),
    );

  test("a resident gets 403 on approve, reject and cancel", async () => {
    for (const action of ["approve", "reject", "cancel"]) {
      const res = await post(`/v1/reservations/any-id/${action}`);
      expect(res.status).toBe(403);
    }
  });
});

// Remove the fixture person so the other suites can insert the same dev user (person is unique per coproperty and user).
afterAll(() => unlinkResidentFixture(DEV_USER_ZETA));
