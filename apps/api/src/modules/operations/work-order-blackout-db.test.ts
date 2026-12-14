// #867 (M7 RN-7 + M11 D-12) against Postgres: an open work task with an area and a window owns one
// reservation_blackout row with source='work_order'. Setting or moving the window writes/moves the
// row, closing (done) or clearing the task removes it, and while it exists reservations overlapping
// it are refused at creation. The admin blackout endpoint never removes work_order rows, and rows
// of another coproperty stay invisible under RLS. Runs only when TEST_DATABASE_URL is set.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_THETA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { resetOperationsFixtures, SEED_UNITS } from "./fixture-store.ts";
import {
  changeWorkTaskStatus,
  createReservation,
  listReservationBlackouts,
  listWorkTasks,
  removeReservationBlackout,
} from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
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
  copropertyId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  roles: [Role.ADMIN_PH],
};

function windowAt(days: number, hours = 2) {
  const startsAt = new Date(Date.now() + days * D);
  return { startsAt, endsAt: new Date(startsAt.getTime() + hours * H) };
}

function bookAt(w: { startsAt: Date; endsAt: Date }) {
  return createReservation(ctxA, {
    area_id: "area-bbq",
    unit_id: SEED_UNITS["2001"],
    starts_at: w.startsAt.toISOString(),
    ends_at: w.endsAt.toISOString(),
    guest_count: 2,
  });
}

async function workOrderRows(copropertyCtx: TenantContext, taskId: string) {
  const rows = await listReservationBlackouts(copropertyCtx, "area-bbq");
  return rows.filter((r) => r.source === "work_order" && r.work_task_id === taskId);
}

describe.skipIf(!DB_TESTS)("#867 work_order blackouts follow the task lifecycle", () => {
  const app = createApp();

  beforeEach(resetOperationsFixtures);

  test("setting area and window on an open task writes the row and blocks reservations", async () => {
    const w = windowAt(12);
    const result = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "todo", areaId: "area-bbq", startsAt: w.startsAt, endsAt: w.endsAt },
      "any",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("setup failed");
    expect(result.task.area_id).toBe("area-bbq");
    expect(result.task.starts_at).toBe(w.startsAt.toISOString());

    const rows = await workOrderRows(ctxA, "task-002");
    expect(rows).toHaveLength(1);
    const row = rows[0]!;
    expect(row.area_id).toBe("area-bbq");
    expect(row.starts_at).toBe(w.startsAt.toISOString());
    expect(row.ends_at).toBe(w.endsAt.toISOString());

    expect(await bookAt(w)).toEqual({ ok: false, code: "blackout" });

    // The admin endpoint does not own work_order rows: removal answers not_found and the row stays.
    expect(await removeReservationBlackout(ctxA, "area-bbq", row.id)).toEqual({ ok: false, code: "not_found" });
    expect(await workOrderRows(ctxA, "task-002")).toHaveLength(1);

    // RLS: the same area in coproperty B does not see A's work-order row.
    expect(await workOrderRows(ctxB, "task-002")).toEqual([]);
  });

  test("closing the task removes the row and unblocks the area", async () => {
    const w = windowAt(12);
    // task-003 is seeded in_review; a same-status PATCH sets its window.
    const set = await changeWorkTaskStatus(
      ctxA,
      "task-003",
      { status: "in_review", areaId: "area-bbq", startsAt: w.startsAt, endsAt: w.endsAt },
      "any",
    );
    expect(set.ok).toBe(true);
    expect(await workOrderRows(ctxA, "task-003")).toHaveLength(1);
    expect(await bookAt(w)).toEqual({ ok: false, code: "blackout" });

    const done = await changeWorkTaskStatus(ctxA, "task-003", { status: "done" }, "any");
    expect(done.ok).toBe(true);
    expect(await workOrderRows(ctxA, "task-003")).toEqual([]);
    const booked = await bookAt(w);
    expect(booked.ok).toBe(true);
  });

  test("moving the window moves the block; clearing it removes the row", async () => {
    const first = windowAt(12);
    const second = windowAt(14);
    const set = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "todo", areaId: "area-bbq", startsAt: first.startsAt, endsAt: first.endsAt },
      "any",
    );
    expect(set.ok).toBe(true);

    const moved = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "todo", areaId: "area-bbq", startsAt: second.startsAt, endsAt: second.endsAt },
      "any",
    );
    expect(moved.ok).toBe(true);
    const rows = await workOrderRows(ctxA, "task-002");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.starts_at).toBe(second.startsAt.toISOString());
    expect((await bookAt(first)).ok).toBe(true);
    expect(await bookAt(second)).toEqual({ ok: false, code: "blackout" });

    const cleared = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "todo", areaId: null, startsAt: null, endsAt: null },
      "any",
    );
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) throw new Error("setup failed");
    expect(cleared.task.area_id).toBeNull();
    expect(await workOrderRows(ctxA, "task-002")).toEqual([]);
    expect((await bookAt(second)).ok).toBe(true);
  });

  test("a task without a window writes no row, and invalid windows are refused without writes", async () => {
    const moved = await changeWorkTaskStatus(ctxA, "task-002", { status: "in_progress" }, "any");
    expect(moved.ok).toBe(true);
    expect(await workOrderRows(ctxA, "task-002")).toEqual([]);

    const w = windowAt(12);
    expect(
      await changeWorkTaskStatus(ctxA, "task-002", { status: "in_progress", areaId: "area-bbq" }, "any"),
    ).toEqual({ ok: false, code: "invalid_window" });
    expect(
      await changeWorkTaskStatus(
        ctxA,
        "task-002",
        { status: "in_progress", areaId: "area-bbq", startsAt: w.endsAt, endsAt: w.startsAt },
        "any",
      ),
    ).toEqual({ ok: false, code: "invalid_window" });
    expect(
      await changeWorkTaskStatus(
        ctxA,
        "task-002",
        { status: "in_progress", areaId: "area-nope", startsAt: w.startsAt, endsAt: w.endsAt },
        "any",
      ),
    ).toEqual({ ok: false, code: "unknown_area" });

    const tasks = await listWorkTasks(ctxA);
    const task = tasks.find((t) => t.id === "task-002");
    expect(task?.area_id).toBeNull();
    expect(task?.status).toBe("in_progress");
    expect(await workOrderRows(ctxA, "task-002")).toEqual([]);
  });

  test("over HTTP: a manager sets the window (200), a partial window is 400 and staff is 403", async () => {
    const w = windowAt(12);
    const call = (user: string, body: unknown) =>
      app.handle(
        new Request("http://localhost/v1/workforce/tasks/task-002", {
          method: "PATCH",
          headers: {
            "x-dev-user-id": user,
            "x-coproperty-id": DEV_COPROPERTY_A,
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        }),
      );

    const partial = await call(DEV_USER_ALPHA, { status: "todo", area_id: "area-bbq" });
    expect(partial.status).toBe(400);
    expect(await partial.json()).toMatchObject({ error: "invalid_payload" });

    const byStaff = await call(DEV_USER_THETA, {
      status: "todo",
      area_id: "area-bbq",
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    });
    expect(byStaff.status).toBe(403);

    const ok = await call(DEV_USER_ALPHA, {
      status: "todo",
      area_id: "area-bbq",
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    });
    expect(ok.status).toBe(200);
    const payload = (await ok.json()) as { task: { area_id: string | null; starts_at: string | null } };
    expect(payload.task.area_id).toBe("area-bbq");
    expect(payload.task.starts_at).toBe(w.startsAt.toISOString());
    expect(await workOrderRows(ctxA, "task-002")).toHaveLength(1);
  });
});
