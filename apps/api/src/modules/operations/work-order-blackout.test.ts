// #867 (M7 RN-7 / M11 D-12): an open work order with an area and a window mirrors a
// source='work_order' reservation_blackout row in the same tenant transaction, blocks reservation
// creation and confirmation while open, and the row is removed when the order is done, unscheduled
// or expired. Runs only when TEST_DATABASE_URL is set, like the other Postgres suites.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { reservationBlackout } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import {
  changeWorkTaskStatus,
  createPqrs,
  createReservation,
  createTaskFromPqrs,
  listReservationBlackouts,
  transitionReservation,
  type WorkTask,
} from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI !== undefined || process.env.REQUIRE_DB !== undefined)) {
  throw new Error("work-order-blackout.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}

const H = 3_600_000;
const D = 24 * H;

const ctxA: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.ADMIN_PH],
};
const ctxB: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_B,
  roles: [Role.ADMIN_PH],
};

function windowAt(days: number, hours = 2): { startsAt: Date; endsAt: Date } {
  const startsAt = new Date(Date.now() + days * D);
  return { startsAt, endsAt: new Date(startsAt.getTime() + hours * H) };
}

/** A fresh M11 work order (todo, unscheduled) created from a routed PQRS case. */
async function openOrder() {
  const pqrs = await createPqrs(ctxA, "Filtración en garaje N2", "PQRS-QUE", "M11");
  const created = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high" });
  if (!created.ok || !created.created) throw new Error("setup failed");
  return created.task;
}
async function workOrderRows(areaId: string) {
  return (await listReservationBlackouts(ctxA, areaId)).filter((b) => b.source === "work_order");
}

const app = createApp();
function call(method: string, path: string, body?: unknown) {
  const headers = new Headers({ "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": DEV_COPROPERTY_A });
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}
describe.skipIf(!DB_TESTS)("#867 work orders mirror blackouts and block reservations", () => {
  beforeEach(resetOperationsFixtures);

  test("scheduling an open order writes one work_order row and blocks creation", async () => {
    const task = await openOrder();
    const w = windowAt(3, 4);
    const patched = await changeWorkTaskStatus(
      ctxA,
      task.id,
      { status: "in_progress", areaId: "area-bbq", startsAt: w.startsAt, endsAt: w.endsAt },
      "any",
    );
    expect(patched.ok).toBe(true);
    const rows = await workOrderRows("area-bbq");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      source: "work_order",
      area_id: "area-bbq",
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    });
    expect(rows[0]?.reason).toContain("Mantenimiento:");
    const blocked = await createReservation(ctxA, {
      area_id: "area-bbq",
      unit_id: SEED_UNITS["2001"],
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
      guest_count: 2,
    });
    expect(blocked).toEqual({ ok: false, code: "blackout" });
  });
  test("confirmation inside the work window is refused; done removes the row and unblocks", async () => {
    const task = await openOrder();
    const w = windowAt(5, 2);
    const pending = await createReservation(ctxA, {
      area_id: "area-salon",
      unit_id: SEED_UNITS["2001"],
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
      guest_count: 5,
    });
    if (!pending.ok) throw new Error("setup failed");
    expect(
      (
        await changeWorkTaskStatus(
          ctxA,
          task.id,
          { status: "in_progress", areaId: "area-salon", startsAt: w.startsAt, endsAt: w.endsAt },
          "any",
        )
      ).ok,
    ).toBe(true);
    expect(await transitionReservation(ctxA, pending.reservation.id, "confirmed", "admin")).toEqual({
      ok: false,
      code: "blackout",
    });
    expect(
      (await changeWorkTaskStatus(ctxA, task.id, { status: "done" }, "any")).ok,
    ).toBe(true);
    expect(await workOrderRows("area-salon")).toEqual([]);
    expect(await transitionReservation(ctxA, pending.reservation.id, "confirmed", "admin")).toMatchObject({
      ok: true,
    });
  });
  test("creating the order from a PQRS with a schedule blocks immediately (HTTP)", async () => {
    const pqrs = await createPqrs(ctxA, "Filtración en zona BBQ", "PQRS-QUE", "M11");
    const w = windowAt(4, 3);
    const res = await call("POST", `/v1/pqrs/${pqrs.id}/work-task`, {
      priority: "high",
      area_id: "area-bbq",
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { task: WorkTask; created: boolean };
    expect(body.created).toBe(true);
    expect(body.task).toMatchObject({
      status: "todo",
      area_id: "area-bbq",
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    });
    expect(await workOrderRows("area-bbq")).toHaveLength(1);
    expect(
      await createReservation(ctxA, {
        area_id: "area-bbq",
        unit_id: SEED_UNITS["2001"],
        starts_at: w.startsAt.toISOString(),
        ends_at: w.endsAt.toISOString(),
        guest_count: 2,
      }),
    ).toEqual({ ok: false, code: "blackout" });
  });
  test("an inverted window, a partial schedule and an unknown area write nothing", async () => {
    const task = await openOrder();
    const w = windowAt(3, 2);
    const inverted = await call("PATCH", `/v1/workforce/tasks/${task.id}`, {
      status: "in_progress",
      area_id: "area-bbq",
      starts_at: w.endsAt.toISOString(),
      ends_at: w.startsAt.toISOString(),
    });
    expect(inverted.status).toBe(400);
    expect(await inverted.json()).toMatchObject({ error: "invalid_window" });
    const partial = await call("PATCH", `/v1/workforce/tasks/${task.id}`, {
      status: "in_progress",
      area_id: "area-bbq",
    });
    expect(partial.status).toBe(400);
    expect(await partial.json()).toMatchObject({ error: "invalid_window" });
    expect(
      await changeWorkTaskStatus(
        ctxA,
        task.id,
        { status: "in_progress", areaId: "area-unknown", startsAt: w.startsAt, endsAt: w.endsAt },
        "any",
      ),
    ).toEqual({ ok: false, code: "unknown_area" });
    expect(await workOrderRows("area-bbq")).toEqual([]);
  });
  test("clearing the schedule removes the row; an expired window never writes one", async () => {
    const task = await openOrder();
    const w = windowAt(3, 4);
    expect(
      (
        await changeWorkTaskStatus(
          ctxA,
          task.id,
          { status: "in_progress", areaId: "area-bbq", startsAt: w.startsAt, endsAt: w.endsAt },
          "any",
        )
      ).ok,
    ).toBe(true);
    expect(await workOrderRows("area-bbq")).toHaveLength(1);
    expect(
      (
        await changeWorkTaskStatus(
          ctxA,
          task.id,
          { status: "blocked", areaId: null, startsAt: null, endsAt: null },
          "any",
        )
      ).ok,
    ).toBe(true);
    expect(await workOrderRows("area-bbq")).toEqual([]);
    const past = { startsAt: new Date(Date.now() - 3 * H), endsAt: new Date(Date.now() - H) };
    expect(
      (
        await changeWorkTaskStatus(
          ctxA,
          task.id,
          { status: "in_progress", areaId: "area-bbq", startsAt: past.startsAt, endsAt: past.endsAt },
          "any",
        )
      ).ok,
    ).toBe(true);
    expect(await workOrderRows("area-bbq")).toEqual([]);
  });
  test("work-order blackouts are tenant scoped: B sees no row and cannot touch A's order", async () => {
    const task = await openOrder();
    const w = windowAt(3, 4);
    expect(
      (
        await changeWorkTaskStatus(
          ctxA,
          task.id,
          { status: "in_progress", areaId: "area-bbq", startsAt: w.startsAt, endsAt: w.endsAt },
          "any",
        )
      ).ok,
    ).toBe(true);
    const [row] = await workOrderRows("area-bbq");
    expect(row).toBeDefined();
    expect(await listReservationBlackouts(ctxB, "area-bbq")).toEqual([]);
    const seenByB = await withTenantContext(ctxB, (tx) =>
      tx.select({ id: reservationBlackout.id }).from(reservationBlackout),
    );
    expect(seenByB.map((r) => r.id)).not.toContain(row?.id);
    expect(await changeWorkTaskStatus(ctxB, task.id, { status: "done" }, "any")).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await workOrderRows("area-bbq")).toHaveLength(1);
  });

  test("two concurrent schedule-only changes: one wins, the other conflicts and mirrors nothing extra", async () => {
    const task = await openOrder();
    const started = await changeWorkTaskStatus(ctxA, task.id, { status: "in_progress" }, "any");
    expect(started.ok).toBe(true);
    const w1 = windowAt(6, 2);
    const w2 = windowAt(8, 2);
    const results = await Promise.all([
      changeWorkTaskStatus(
        ctxA,
        task.id,
        { status: "in_progress", areaId: "area-bbq", startsAt: w1.startsAt, endsAt: w1.endsAt },
        "any",
      ),
      changeWorkTaskStatus(
        ctxA,
        task.id,
        { status: "in_progress", areaId: "area-salon", startsAt: w2.startsAt, endsAt: w2.endsAt },
        "any",
      ),
    ]);
    expect(results.map((r) => r.ok).sort()).toEqual([false, true]);
    expect(results.find((r) => !r.ok)).toMatchObject({ ok: false, code: "conflict" });
    const winnerArea = results[0]?.ok ? "area-bbq" : "area-salon";
    const loserArea = winnerArea === "area-bbq" ? "area-salon" : "area-bbq";
    expect(await workOrderRows(winnerArea)).toHaveLength(1);
    expect(await workOrderRows(loserArea)).toEqual([]);
  });
});