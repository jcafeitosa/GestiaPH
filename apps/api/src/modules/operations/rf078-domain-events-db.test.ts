// #360 / RF-078 against Postgres: each relevant mutation of a work task (created from a case, status change) and of an
// admin reservation blackout (create, remove) appends its catalog event to event_store in the same transaction. A refused
// transition writes no event. Runs only when TEST_DATABASE_URL is set (the API test job sets it; no skip in CI).
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { eventStore } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_THETA,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { Role } from "../../auth/roles.ts";
import { changeWorkTaskStatus, createPqrs, createReservationBlackout, createTaskFromPqrs, removeReservationBlackout } from "./store.ts";
import { ensureAssigneeMembersOfA, resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const ctxA: TenantContext = {
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId: DEV_COPROPERTY_A,
  roles: [Role.ADMIN_PH],
};
const H = 3_600_000;

function eventsOf(streamId: string) {
  return withTenantContext(ctxA, (tx) =>
    tx.select().from(eventStore).where(eq(eventStore.streamId, streamId)).orderBy(eventStore.streamVersion),
  );
}

describe.skipIf(!DB_TESTS)("#360 RF-078 work task events (store writes the event in the same tx)", () => {
  beforeAll(ensureAssigneeMembersOfA);
  beforeEach(resetOperationsFixtures);

  test("creating a task from a case appends operations.work_task.created.v1 on work_task:<id>", async () => {
    const pqrs = await createPqrs(ctxA, "Filtración en cuarto de bombas", "PQRS-QUE", "M11");
    const created = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high" });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const taskId = created.task.id;
    const events = await eventsOf(`work_task:${taskId}`);
    expect(events.map((e) => e.type)).toEqual(["operations.work_task.created.v1"]);
    expect(events[0]?.actorUserId).toBe(DEV_USER_ALPHA);
    expect(events[0]?.payload).toEqual({
      work_task_id: taskId,
      coproperty_id: DEV_COPROPERTY_A,
      status: "todo",
      actor: DEV_USER_ALPHA,
    });
  });

  test("a status change appends operations.work_task.status_changed.v1 with from and to, and no assignee", async () => {
    const before = await eventsOf("work_task:task-002");
    const result = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "in_progress", assigneeUserId: DEV_USER_THETA },
      "any",
    );
    expect(result.ok).toBe(true);
    const after = await eventsOf("work_task:task-002");
    const added = after.slice(before.length);
    expect(added.map((e) => e.type)).toEqual(["operations.work_task.status_changed.v1"]);
    expect(added[0]?.payload).toEqual({
      work_task_id: "task-002",
      coproperty_id: DEV_COPROPERTY_A,
      from_status: "todo",
      to_status: "in_progress",
      actor: DEV_USER_ALPHA,
    });
  });

  test("a refused transition writes no work task event", async () => {
    const before = await eventsOf("work_task:task-002");
    const result = await changeWorkTaskStatus(ctxA, "task-002", { status: "done" }, "any");
    expect(result).toEqual({ ok: false, code: "invalid_transition" });
    expect((await eventsOf("work_task:task-002")).length).toBe(before.length);
  });
});

describe.skipIf(!DB_TESTS)("#360 RF-078 reservation blackout events (admin create and remove)", () => {
  beforeEach(resetOperationsFixtures);

  function windowAt(days: number) {
    const startsAt = new Date(Date.now() + days * 24 * H);
    return { startsAt, endsAt: new Date(startsAt.getTime() + 2 * H) };
  }

  test("creating an admin blackout appends operations.reservation_blackout.created.v1 with no reason text", async () => {
    const w = windowAt(21);
    const created = await createReservationBlackout(ctxA, "area-bbq", {
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
      reason: "Mantenimiento preventivo",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const events = await eventsOf(`reservation_blackout:${created.blackout.id}`);
    expect(events.map((e) => e.type)).toEqual(["operations.reservation_blackout.created.v1"]);
    expect(events[0]?.payload).toEqual({
      blackout_id: created.blackout.id,
      coproperty_id: DEV_COPROPERTY_A,
      common_area_id: "area-bbq",
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
      actor: DEV_USER_ALPHA,
    });
  });

  test("removing an admin blackout appends operations.reservation_blackout.removed.v1 on the same stream", async () => {
    const w = windowAt(22);
    const created = await createReservationBlackout(ctxA, "area-bbq", {
      starts_at: w.startsAt.toISOString(),
      ends_at: w.endsAt.toISOString(),
    });
    if (!created.ok) throw new Error("fixture blackout not created");
    const removed = await removeReservationBlackout(ctxA, "area-bbq", created.blackout.id);
    expect(removed).toEqual({ ok: true });
    const events = await eventsOf(`reservation_blackout:${created.blackout.id}`);
    expect(events.map((e) => e.type)).toEqual([
      "operations.reservation_blackout.created.v1",
      "operations.reservation_blackout.removed.v1",
    ]);
    expect(events[1]?.payload).toEqual({
      blackout_id: created.blackout.id,
      coproperty_id: DEV_COPROPERTY_A,
      common_area_id: "area-bbq",
      actor: DEV_USER_ALPHA,
    });
  });

  test("an unknown blackout removal writes no event", async () => {
    const missing = "33333333-3333-4333-8333-333333333333";
    expect(await removeReservationBlackout(ctxA, "area-bbq", missing)).toEqual({ ok: false, code: "not_found" });
    expect(await eventsOf(`reservation_blackout:${missing}`)).toEqual([]);
  });
});
