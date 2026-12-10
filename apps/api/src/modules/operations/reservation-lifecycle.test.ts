// M7 reservation lifecycle against Postgres: policy rules wired into the store, approve/reject/cancel,
// and cross-tenant isolation of the transitions. Runs only when TEST_DATABASE_URL is set.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { createReservation, listReservations, resetOperationsFixtures, transitionReservation } from "./store.ts";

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
const ctxB = ctxFor(DEV_COPROPERTY_B);

const slot = (days: number, hours = 2) => ({
  starts_at: new Date(Date.now() + days * D).toISOString(),
  ends_at: new Date(Date.now() + days * D + hours * H).toISOString(),
});

describe.skipIf(!DB_TESTS)("M7 rules wired into createReservation", () => {
  beforeEach(resetOperationsFixtures);

  test("a reservation under 24 h ahead answers too_soon", async () => {
    const r = await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2001", ...slot(0.5), guest_count: 2 });
    expect(r).toEqual({ ok: false, code: "too_soon" });
  });

  test("a reservation over 90 days ahead answers too_far", async () => {
    const r = await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2001", ...slot(100), guest_count: 2 });
    expect(r).toEqual({ ok: false, code: "too_far" });
  });

  test("a reservation longer than 4 h answers too_long", async () => {
    const r = await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2001", ...slot(10, 5), guest_count: 2 });
    expect(r).toEqual({ ok: false, code: "too_long" });
  });

  test("a unit cannot hold a third active reservation", async () => {
    for (const day of [10, 11]) {
      const ok = await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2001", ...slot(day), guest_count: 2 });
      expect(ok.ok).toBe(true);
    }
    const third = await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2001", ...slot(12), guest_count: 2 });
    expect(third).toEqual({ ok: false, code: "active_limit" });
  });

  test("a cancelled reservation frees one of the unit's active slots", async () => {
    const first = await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2001", ...slot(10), guest_count: 2 });
    await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2001", ...slot(11), guest_count: 2 });
    if (!first.ok) throw new Error("setup failed");
    expect((await transitionReservation(ctxA, first.reservation.id, "cancelled", "admin")).ok).toBe(true);
    const third = await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2001", ...slot(12), guest_count: 2 });
    expect(third.ok).toBe(true);
  });

  test("the limit is per unit, not per coproperty", async () => {
    for (const day of [10, 11]) {
      await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2001", ...slot(day), guest_count: 2 });
    }
    const other = await createReservation(ctxA, { area_id: "area-bbq", unit_id: "2002", ...slot(12), guest_count: 2 });
    expect(other.ok).toBe(true);
  });
});

describe.skipIf(!DB_TESTS)("M7 approve, reject and cancel", () => {
  beforeEach(resetOperationsFixtures);

  async function pending(): Promise<string> {
    const r = await createReservation(ctxA, { area_id: "area-salon", unit_id: "2001", ...slot(10), guest_count: 5 });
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
    const again = await createReservation(ctxA, { area_id: "area-salon", unit_id: "2001", ...slot(10), guest_count: 5 });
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
    const [row] = (await listReservations(ctxA)).filter((x) => x.id === id);
    expect(row?.status).toBe("pending");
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
