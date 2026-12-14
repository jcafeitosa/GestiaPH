// #867 (M7 RN-7 / M11 D-12): an active work order with an area window writes a
// reservation_blackout row with source='work_order', concluding the order removes it, and none of
// it leaks across copropiedades. Real Postgres only (scripts/test-db.sh), no mocks.
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { commonArea, reservationBlackout } from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_IOTA,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { ensureAssigneeMembersOfA, resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import {
  changeWorkTaskStatus,
  createPqrs,
  createReservation,
  createTaskFromPqrs,
  listReservationBlackouts,
  removeReservationBlackout,
  type ReservationBlackout,
} from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI !== undefined || process.env.REQUIRE_DB !== undefined)) {
  throw new Error("work-order-blackout-db.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}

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

/** A reservation-legal window (10 days ahead, 2 h) so only the blackout can refuse the booking. */
function windowAt(daysAhead: number) {
  const startsAt = new Date(Date.now() + daysAhead * D);
  return { startsAt, endsAt: new Date(startsAt.getTime() + 2 * H) };
}

async function workOrderBlackouts(
  ctx: TenantContext,
  areaId: string,
  workTaskId: string,
): Promise<ReservationBlackout[]> {
  return (await listReservationBlackouts(ctx, areaId)).filter(
    (b) => b.source === "work_order" && b.work_task_id === workTaskId,
  );
}

async function attemptBooking(areaId: string, w: { startsAt: Date; endsAt: Date }) {
  return createReservation(ctxA, {
    area_id: areaId,
    unit_id: SEED_UNITS["2001"],
    starts_at: w.startsAt.toISOString(),
    ends_at: w.endsAt.toISOString(),
    guest_count: 2,
  });
}

async function maintenanceTaskWithWindow(ctx: TenantContext, areaId: string, w: { startsAt: Date; endsAt: Date }) {
  const pqrs = await createPqrs(ctx, "Mantenimiento de la zona húmeda", "PQRS-QUE", "M11");
  const created = await createTaskFromPqrs(ctx, pqrs.id, {
    priority: "high",
    areaId,
    startsAt: w.startsAt,
    endsAt: w.endsAt,
  });
  if (!created.ok) throw new Error(`setup failed: ${created.code}`);
  return created.task;
}

describe.skipIf(!DB_TESTS)("#867 creating a work order writes its work_order blackout (RN-7)", () => {
  beforeEach(resetOperationsFixtures);

  test("the task keeps the triple and the blackout blocks a reservation inside the window", async () => {
    const w = windowAt(10);
    const task = await maintenanceTaskWithWindow(ctxA, "area-bbq", w);
    expect(task).toMatchObject({
      area_id: "area-bbq",
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
      status: "todo",
    });

    const rows = await workOrderBlackouts(ctxA, "area-bbq", task.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      source: "work_order",
      work_task_id: task.id,
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    });

    expect(await attemptBooking("area-bbq", w)).toEqual({ ok: false, code: "blackout" });
    // A window after the blackout still books: the block covers only the order's window.
    const after = { startsAt: new Date(w.endsAt.getTime() + H), endsAt: new Date(w.endsAt.getTime() + 3 * H) };
    expect((await attemptBooking("area-bbq", after)).ok).toBe(true);
  });

  test("a task without the triple writes no blackout and blocks nothing", async () => {
    const w = windowAt(11);
    const pqrs = await createPqrs(ctxA, "Revisar la bomba del cuarto de máquinas", "PQRS-QUE", "M11");
    const created = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "routine" });
    if (!created.ok) throw new Error("setup failed");
    expect(created.task).toMatchObject({ area_id: null, starts_at: null, ends_at: null });
    expect(await workOrderBlackouts(ctxA, "area-bbq", created.task.id)).toEqual([]);
    expect((await attemptBooking("area-bbq", w)).ok).toBe(true);
  });

  test("a partial or inverted triple, or an unknown area, creates no task and no blackout", async () => {
    const w = windowAt(12);
    const pqrs = await createPqrs(ctxA, "Cambiar la malla de la cancha", "PQRS-QUE", "M11");
    expect(
      await createTaskFromPqrs(ctxA, pqrs.id, { priority: "routine", areaId: "area-bbq", startsAt: w.startsAt }),
    ).toEqual({ ok: false, code: "invalid_window" });
    expect(
      await createTaskFromPqrs(ctxA, pqrs.id, {
        priority: "routine",
        areaId: "area-bbq",
        startsAt: w.endsAt,
        endsAt: w.startsAt,
      }),
    ).toEqual({ ok: false, code: "invalid_window" });
    expect(
      await createTaskFromPqrs(ctxA, pqrs.id, {
        priority: "routine",
        areaId: "area-inexistente",
        startsAt: w.startsAt,
        endsAt: w.endsAt,
      }),
    ).toEqual({ ok: false, code: "unknown_area" });
    const listed = await listReservationBlackouts(ctxA, "area-bbq");
    expect(listed.some((b) => b.source === "work_order")).toBe(false);
  });
});

describe.skipIf(!DB_TESTS)("#867 activating and concluding an order syncs its blackout", () => {
  beforeAll(ensureAssigneeMembersOfA);
  beforeEach(resetOperationsFixtures);

  test("PATCH activation writes the blackout once; concluding removes it and frees the window", async () => {
    const w = windowAt(13);
    // Seeded task-002 (todo, manual) has no triple yet: activating it with one writes the row.
    const activated = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "in_progress", areaId: "area-salon", startsAt: w.startsAt, endsAt: w.endsAt },
      "any",
    );
    expect(activated.ok).toBe(true);
    expect(activated.ok && activated.task.area_id).toBe("area-salon");
    expect(await workOrderBlackouts(ctxA, "area-salon", "task-002")).toHaveLength(1);
    expect(await attemptBooking("area-salon", w)).toEqual({ ok: false, code: "blackout" });

    // An assignee-only PATCH on the still-active order keeps exactly one blackout (no duplicate).
    const reassigned = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "in_progress", assigneeUserId: DEV_USER_IOTA },
      "any",
    );
    expect(reassigned.ok).toBe(true);
    expect(await workOrderBlackouts(ctxA, "area-salon", "task-002")).toHaveLength(1);

    // Concluding (in_progress -> in_review -> done) removes the row; the triple stays as history.
    expect((await changeWorkTaskStatus(ctxA, "task-002", { status: "in_review" }, "any")).ok).toBe(true);
    const done = await changeWorkTaskStatus(ctxA, "task-002", { status: "done" }, "any");
    expect(done.ok).toBe(true);
    expect(done.ok && done.task.area_id).toBe("area-salon");
    expect(await workOrderBlackouts(ctxA, "area-salon", "task-002")).toEqual([]);
    expect((await attemptBooking("area-salon", w)).ok).toBe(true);
  });

  test("clearing the triple of an active order removes its blackout", async () => {
    const w = windowAt(14);
    const withWindow = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "in_progress", areaId: "area-bbq", startsAt: w.startsAt, endsAt: w.endsAt },
      "any",
    );
    expect(withWindow.ok).toBe(true);
    expect(await workOrderBlackouts(ctxA, "area-bbq", "task-002")).toHaveLength(1);

    const cleared = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "in_progress", areaId: null, startsAt: null, endsAt: null },
      "any",
    );
    expect(cleared.ok).toBe(true);
    expect(cleared.ok && cleared.task.area_id).toBeNull();
    expect(await workOrderBlackouts(ctxA, "area-bbq", "task-002")).toEqual([]);
  });

  test("HTTP PATCH sets the window, HTTP done removes the blackout, an inverted window is 400", async () => {
    const app = createApp();
    const w = windowAt(15);
    const patch = (body: unknown) =>
      app.handle(
        new Request("http://localhost/v1/workforce/tasks/task-002", {
          method: "PATCH",
          headers: {
            "x-dev-user-id": DEV_USER_ALPHA,
            "x-coproperty-id": DEV_COPROPERTY_A,
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        }),
      );

    const bad = await patch({
      status: "in_progress",
      area_id: "area-bbq",
      starts_at: w.endsAt.toISOString(),
      ends_at: w.startsAt.toISOString(),
    });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: "invalid_window" });

    const ok = await patch({
      status: "in_progress",
      area_id: "area-bbq",
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    });
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { task: { area_id: string | null } }).task.area_id).toBe("area-bbq");
    expect(await workOrderBlackouts(ctxA, "area-bbq", "task-002")).toHaveLength(1);

    const done = await patch({ status: "done" });
    expect(done.status).toBe(200);
    expect(await workOrderBlackouts(ctxA, "area-bbq", "task-002")).toEqual([]);
  });

  test("two overlapping orders each keep one row; concluding one still leaves the window blocked", async () => {
    const w = windowAt(18);
    const first = await maintenanceTaskWithWindow(ctxA, "area-bbq", w);
    const second = await maintenanceTaskWithWindow(ctxA, "area-bbq", w);
    expect(await workOrderBlackouts(ctxA, "area-bbq", first.id)).toHaveLength(1);
    expect(await workOrderBlackouts(ctxA, "area-bbq", second.id)).toHaveLength(1);
    expect(await attemptBooking("area-bbq", w)).toEqual({ ok: false, code: "blackout" });

    expect((await changeWorkTaskStatus(ctxA, first.id, { status: "in_progress" }, "any")).ok).toBe(true);
    expect((await changeWorkTaskStatus(ctxA, first.id, { status: "done" }, "any")).ok).toBe(true);
    expect(await workOrderBlackouts(ctxA, "area-bbq", first.id)).toEqual([]);
    expect(await workOrderBlackouts(ctxA, "area-bbq", second.id)).toHaveLength(1);
    expect(await attemptBooking("area-bbq", w)).toEqual({ ok: false, code: "blackout" });

    expect((await changeWorkTaskStatus(ctxA, second.id, { status: "in_progress" }, "any")).ok).toBe(true);
    expect((await changeWorkTaskStatus(ctxA, second.id, { status: "done" }, "any")).ok).toBe(true);
    expect((await attemptBooking("area-bbq", w)).ok).toBe(true);
  });

  test("the admin delete route cannot remove a work-order row of an open order", async () => {
    const w = windowAt(19);
    const task = await maintenanceTaskWithWindow(ctxA, "area-bbq", w);
    const [row] = await workOrderBlackouts(ctxA, "area-bbq", task.id);
    expect(row).toBeDefined();
    expect(await removeReservationBlackout(ctxA, "area-bbq", row!.id)).toEqual({ ok: false, code: "not_found" });
    expect(await workOrderBlackouts(ctxA, "area-bbq", task.id)).toHaveLength(1);
    expect(await attemptBooking("area-bbq", w)).toEqual({ ok: false, code: "blackout" });
  });
});

describe.skipIf(!DB_TESTS)("#867 cross-tenant isolation of work-order blackouts", () => {
  // The operations fixture seeds coproperty A only; B gets its coproperty row and the same seeded
  // area ids here, idempotently, so this suite also passes when run on its own.
  beforeEach(async () => {
    await resetOperationsFixtures();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administración de desarrollo" });
    await ownerInsertCoproperties({
      id: DEV_COPROPERTY_B,
      managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
      displayName: "Conjunto de desarrollo B",
      countryCode: "CO",
    });
    await ownerTx(DEV_COPROPERTY_B, (tx) =>
      tx
        .insert(commonArea)
        .values({ id: "area-bbq", copropertyId: DEV_COPROPERTY_B, name: "Zona BBQ", maxOccupancy: 12, approvalMode: "auto" })
        .onConflictDoNothing(),
    );
  });

  test("B cannot see, conclude or clear A's order blackout; A's row survives B's attempts", async () => {
    const w = windowAt(16);
    const taskA = await maintenanceTaskWithWindow(ctxA, "area-bbq", w);
    expect(await workOrderBlackouts(ctxA, "area-bbq", taskA.id)).toHaveLength(1);

    // Read path: B lists nothing of A's row, and a raw RLS read under B sees none of it either.
    expect(await workOrderBlackouts(ctxB, "area-bbq", taskA.id)).toEqual([]);
    const rawSeen = await withTenantContext(ctxB, (tx) =>
      tx.select({ id: reservationBlackout.id }).from(reservationBlackout).where(eq(reservationBlackout.workTaskId, taskA.id)),
    );
    expect(rawSeen).toEqual([]);

    // Write path: B cannot conclude A's task (not_found) nor clear its window.
    expect(await changeWorkTaskStatus(ctxB, taskA.id, { status: "in_progress" }, "any")).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await workOrderBlackouts(ctxA, "area-bbq", taskA.id)).toHaveLength(1);
    expect(await attemptBooking("area-bbq", w)).toEqual({ ok: false, code: "blackout" });

    // B's own order on the same area/window is independent: concluding it leaves A's row intact.
    const taskB = await maintenanceTaskWithWindow(ctxB, "area-bbq", w);
    expect(await workOrderBlackouts(ctxB, "area-bbq", taskB.id)).toHaveLength(1);
    expect((await changeWorkTaskStatus(ctxB, taskB.id, { status: "in_progress" }, "any")).ok).toBe(true);
    expect((await changeWorkTaskStatus(ctxB, taskB.id, { status: "done" }, "any")).ok).toBe(true);
    expect(await workOrderBlackouts(ctxB, "area-bbq", taskB.id)).toEqual([]);
    expect(await workOrderBlackouts(ctxA, "area-bbq", taskA.id)).toHaveLength(1);
  });

  test("an area that exists only in B is unknown_area for A's order", async () => {
    const onlyB = "area-solo-b-867";
    try {
      await ownerTx(DEV_COPROPERTY_B, (tx) =>
        tx.insert(commonArea).values({ id: onlyB, copropertyId: DEV_COPROPERTY_B, name: "Zona solo B", maxOccupancy: 5, approvalMode: "auto" }),
      );
      const w = windowAt(17);
      const pqrs = await createPqrs(ctxA, "Arreglo en zona de B", "PQRS-QUE", "M11");
      expect(
        await createTaskFromPqrs(ctxA, pqrs.id, {
          priority: "routine",
          areaId: onlyB,
          startsAt: w.startsAt,
          endsAt: w.endsAt,
        }),
      ).toEqual({ ok: false, code: "unknown_area" });
    } finally {
      await ownerTx(DEV_COPROPERTY_B, (tx) => tx.delete(commonArea).where(eq(commonArea.id, onlyB)));
    }
  });
});
