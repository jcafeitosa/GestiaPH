// M11 work task persistence (migration 0105) against Postgres: the grants the app role holds, the append-only history,
// the database-level PQRS link, the history written by the store, the create-from-PQRS route with its role gate, and
// cross-tenant isolation of the new table. Runs only when TEST_DATABASE_URL is set; role gates that run before the
// database are covered without it.
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { ownerTx } from "../../tenant/owner-write.ts";
import { createApp } from "../../app.ts";
import { Role, type RoleId } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { workTask, workTaskEvent } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { enterOwnerTenantScope, withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  changeWorkTaskStatus,
  createPqrs,
  createTaskFromPqrs,
  listWorkTasks,
} from "./store.ts";
import { ensureAssigneeMembersOfA, resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI !== undefined || process.env.REQUIRE_DB !== undefined)) {
  throw new Error("work-task-persistence.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}
const app = createApp();

const ctxFor = (
  copropertyId: string,
  userId: string = DEV_USER_ALPHA,
  roles: RoleId[] = [Role.ADMIN_PH],
): TenantContext => ({
  userId,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles,
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B, DEV_USER_BETA);

/** Runs as the table owner with one coproperty's scope (FORCE RLS applies to the owner too). */
function asOwner<T>(
  copropertyId: string,
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, copropertyId);
    return fn(tx);
  });
}

/** Drizzle wraps driver errors ("Failed query: ..."); the Postgres message sits in the cause chain. */
async function failureOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    const parts: string[] = [];
    for (let e: unknown = error; e; e = (e as { cause?: unknown }).cause) {
      parts.push(String((e as { message?: unknown }).message ?? e));
    }
    return parts.join(" | ");
  }
  return "no error";
}

function request(
  method: string,
  path: string,
  user: string,
  body?: unknown,
  copropertyId = DEV_COPROPERTY_A,
): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: {
      "x-dev-user-id": user,
      "x-coproperty-id": copropertyId,
      "content-type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function historyOf(ctx: TenantContext, taskId: string) {
  return withTenantContext(ctx, (tx) =>
    tx
      .select()
      .from(workTaskEvent)
      .where(sql`${workTaskEvent.workTaskId} = ${taskId}`)
      .orderBy(workTaskEvent.seq),
  );
}
async function historyOfPqrs(pqrsId: string) {
  const task = (await listWorkTasks(ctxA)).find((item) => item.source_id === pqrsId);
  return task ? historyOf(ctxA, task.id) : [];
}

/** Every history row of coproperty A, to detect any write the refused requests might have made. */
async function allHistoryOfA(): Promise<number> {
  return (await withTenantContext(ctxA, (tx) => tx.select().from(workTaskEvent))).length;
}


/**
 * Starts each case from an empty history. The seed writes history for the demo tasks, and these tests count the
 * rows they add, so the seeded rows are removed here (owner connection, test only). The seed itself is covered by
 * the seed test in this module.
 */
async function resetWithEmptyHistory(): Promise<void> {
  await resetOperationsFixtures();
  await ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`truncate "work_task_event"`));
}

describe("grants of migration 0105 (no database needed beyond the migrated schema)", () => {
  test.skipIf(!DB_TESTS)(
    "gestiaph_app may insert tasks, change only status and assignee, and append history",
    async () => {
      const rows = (await db.execute(sql`
      select
        has_table_privilege('gestiaph_app', 'work_task', 'INSERT') as task_insert,
        has_column_privilege('gestiaph_app', 'work_task', 'status', 'UPDATE') as status_update,
        has_column_privilege('gestiaph_app', 'work_task', 'assignee_user_id', 'UPDATE') as assignee_update,
        has_column_privilege('gestiaph_app', 'work_task', 'priority', 'UPDATE') as priority_update,
        has_table_privilege('gestiaph_app', 'work_task_event', 'SELECT') as event_select,
        has_table_privilege('gestiaph_app', 'work_task_event', 'INSERT') as event_insert,
        has_table_privilege('gestiaph_app', 'work_task_event', 'UPDATE') as event_update,
        has_table_privilege('gestiaph_app', 'work_task_event', 'DELETE') as event_delete,
        has_table_privilege('gestiaph_app', 'work_task_event', 'TRUNCATE') as event_truncate
    `)) as unknown as Array<Record<string, boolean>>;
      expect(rows[0]).toEqual({
        task_insert: true,
        status_update: true,
        assignee_update: true,
        priority_update: false,
        event_select: true,
        event_insert: true,
        event_update: false,
        event_delete: false,
        event_truncate: false,
      });
    },
  );
});

describe.skipIf(!DB_TESTS)("work_task_event is append-only", () => {
  beforeAll(ensureAssigneeMembersOfA);
  beforeEach(resetWithEmptyHistory);

  test("the owner's UPDATE and DELETE are refused by the trigger", async () => {
    await createTaskFromPqrs(
      ctxA,
      (await createPqrs(ctxA, "Grieta en muro medianero", "PQRS-QUE", "M11"))
        .id,
      {
        priority: "routine",
      },
    );
    expect(
      await failureOf(
        asOwner(DEV_COPROPERTY_A, (tx) =>
          tx.execute(sql`update "work_task_event" set "actor_user_id" = 'x'`),
        ),
      ),
    ).toMatch(/append-only/);
    expect(
      await failureOf(
        asOwner(DEV_COPROPERTY_A, (tx) =>
          tx.execute(sql`delete from "work_task_event"`),
        ),
      ),
    ).toMatch(/append-only/);
  });

  test("the app role cannot UPDATE, DELETE or TRUNCATE the history (grants; the trigger covers the owner's UPDATE and DELETE)", async () => {
    await createTaskFromPqrs(
      ctxA,
      (await createPqrs(ctxA, "Olor a gas en sótano", "PQRS-QUE", "M11")).id,
      {
        priority: "emergency",
      },
    );
    expect(
      await failureOf(
        withTenantContext(ctxA, (tx) => tx.execute(sql`update "work_task_event" set "actor_user_id" = 'x'`)),
      ),
    ).toMatch(/permission denied/);
    expect(
      await failureOf(withTenantContext(ctxA, (tx) => tx.execute(sql`delete from "work_task_event"`))),
    ).toMatch(/permission denied/);
    expect(
      await failureOf(withTenantContext(ctxA, (tx) => tx.execute(sql`truncate "work_task_event"`))),
    ).toMatch(/permission denied/);
    expect(await allHistoryOfA()).toBeGreaterThan(0);
  });

  test("the app role has no UPDATE or DELETE on the history", async () => {
    await createTaskFromPqrs(
      ctxA,
      (await createPqrs(ctxA, "Olor a gas en sótano", "PQRS-QUE", "M11")).id,
      {
        priority: "emergency",
      },
    );
    expect(
      await failureOf(
        withTenantContext(ctxA, (tx) =>
          tx.execute(sql`update "work_task_event" set "actor_user_id" = 'x'`),
        ),
      ),
    ).toMatch(/permission denied/);
    expect(
      await failureOf(
        withTenantContext(ctxA, (tx) =>
          tx.execute(sql`delete from "work_task_event"`),
        ),
      ),
    ).toMatch(/permission denied/);
  });
});

describe.skipIf(!DB_TESTS)("history written by the store", () => {
  beforeAll(ensureAssigneeMembersOfA);
  beforeEach(resetWithEmptyHistory);

  test("creating a task from a case records one 'created' event with the actor", async () => {
    const pqrs = await createPqrs(
      ctxA,
      "Filtración en cuarto de bombas",
      "PQRS-QUE",
      "M11",
    );
    await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high" });
    const events = await historyOfPqrs(pqrs.id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      eventType: "created",
      toStatus: "todo",
      fromStatus: null,
      actorUserId: DEV_USER_ALPHA,
    });
  });

  test("each status change records from, to and the assignee before and after", async () => {
    await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "in_progress", assigneeUserId: DEV_USER_THETA },
      "any",
    );
    await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "in_review" },
      "any",
    );
    const events = await historyOf(ctxA, "task-002");
    expect(events.map((e) => [e.fromStatus, e.toStatus])).toEqual([
      ["todo", "in_progress"],
      ["in_progress", "in_review"],
    ]);
    expect(events[0]).toMatchObject({
      fromAssigneeUserId: null,
      toAssigneeUserId: DEV_USER_THETA,
    });
    expect(events[1]).toMatchObject({
      fromAssigneeUserId: DEV_USER_THETA,
      toAssigneeUserId: DEV_USER_THETA,
    });
  });
  test("assigning without changing status records status_changed with equal from and to", async () => {
    const result = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "todo", assigneeUserId: DEV_USER_THETA },
      "any",
    );
    expect(result.ok).toBe(true);
    const events = await historyOf(ctxA, "task-002");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      eventType: "status_changed",
      fromStatus: "todo",
      toStatus: "todo",
      fromAssigneeUserId: null,
      toAssigneeUserId: DEV_USER_THETA,
    });
  });

  test("a refused transition writes no history", async () => {
    const result = await changeWorkTaskStatus(
      ctxA,
      "task-002",
      { status: "done" },
      "any",
    );
    expect(result).toEqual({ ok: false, code: "invalid_transition" });
    expect(await historyOf(ctxA, "task-002")).toHaveLength(0);
  });
});

describe.skipIf(!DB_TESTS)(
  "PQRS link and uniqueness enforced by the database",
  () => {
    beforeAll(ensureAssigneeMembersOfA);
  beforeEach(resetWithEmptyHistory);

    test("a second task for the same case is refused by the unique index (RN-10)", async () => {
      const pqrs = await createPqrs(
        ctxA,
        "Ruido de obra sin permiso",
        "PQRS-QUE",
        "M11",
      );
      await createTaskFromPqrs(ctxA, pqrs.id, { priority: "routine" });
      expect(
        await failureOf(
          asOwner(DEV_COPROPERTY_A, (tx) =>
            tx.insert(workTask).values({
              id: "task-dup",
              copropertyId: DEV_COPROPERTY_A,
              title: "Duplicada",
              status: "todo",
              priority: "routine",
              sourceType: "pqrs",
              sourceId: pqrs.id,
              pqrsId: pqrs.id,
              dueAt: null,
            }),
          ),
        ),
      ).toMatch(/work_task_pqrs_unique|duplicate key/);
    });

    test("a task that names a case must have source pqrs", async () => {
      expect(
        await failureOf(
          asOwner(DEV_COPROPERTY_A, (tx) =>
            tx.insert(workTask).values({
              id: "task-bad-link",
              copropertyId: DEV_COPROPERTY_A,
              title: "Vínculo inconsistente",
              status: "todo",
              priority: "routine",
              sourceType: "manual",
              sourceId: null,
              pqrsId: "pqrs-001",
              dueAt: null,
            }),
          ),
        ),
      ).toMatch(/work_task_pqrs_link_check/);
    });

    test("an emergency task gets its 2 h response deadline from the case; a routine one has none (D-6)", async () => {
      const pqrs = await createPqrs(
        ctxA,
        "Fuga de gas en torre B",
        "PQRS-QUE",
        "M11",
      );
      const result = await createTaskFromPqrs(ctxA, pqrs.id, {
        priority: "emergency",
      });
      expect(result.ok && result.task.due_at).toBe(
        new Date(Date.parse(pqrs.created_at) + 2 * 3_600_000).toISOString(),
      );
      const other = await createPqrs(
        ctxA,
        "Bombillo fundido",
        "PQRS-QUE",
        "M11",
      );
      const routine = await createTaskFromPqrs(ctxA, other.id, {
        priority: "routine",
      });
      expect(routine.ok && routine.task.due_at).toBeNull();
    });
  },
);

describe.skipIf(!DB_TESTS)(
  "POST /v1/pqrs/:id/work-task: role gate and answers",
  () => {
    beforeAll(ensureAssigneeMembersOfA);
  beforeEach(resetWithEmptyHistory);

    test("admin_ph creates the task (201), and asking again returns it (200, RN-10)", async () => {
      const pqrs = await createPqrs(
        ctxA,
        "Puerta de garaje atascada",
        "PQRS-QUE",
        "M11",
      );
      const first = await app.handle(
        request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_ALPHA, {
          priority: "high",
        }),
      );
      expect(first.status).toBe(201);
      expect(await first.json()).toMatchObject({
        created: true,
        task: { source_type: "pqrs", source_id: pqrs.id, status: "todo" },
      });
      const second = await app.handle(
        request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_ALPHA, {
          priority: "high",
        }),
      );
      expect(second.status).toBe(200);
      expect(await second.json()).toMatchObject({ created: false });
      expect(
        (await listWorkTasks(ctxA)).filter((t) => t.source_id === pqrs.id),
      ).toHaveLength(1);
    });

    test("director may create it too: 201, created true, and the created event is by DEV_USER_ETA", async () => {
      const pqrs = await createPqrs(
        ctxA,
        "Gotera en cubierta",
        "PQRS-QUE",
        "M11",
      );
      const res = await app.handle(
        request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_ETA, {
          priority: "routine",
        }),
      );
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({
        created: true,
        task: { source_type: "pqrs", source_id: pqrs.id },
      });
      const events = await historyOfPqrs(pqrs.id);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ eventType: "created", actorUserId: DEV_USER_ETA });
    });

    test("staff, porteria and missing priority are refused before any write", async () => {
      const pqrs = await createPqrs(
        ctxA,
        "Charco en parqueadero",
        "PQRS-QUE",
        "M11",
      );
      // The seed and other suites share this coproperty, so count the tasks and history before the first refused request.
      const tasksBefore = (await listWorkTasks(ctxA)).length;
      const historyBefore = await allHistoryOfA();
      expect(
        (
          await app.handle(
            request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_THETA, {
              priority: "routine",
            }),
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await app.handle(
            request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_DELTA, {
              priority: "routine",
            }),
          )
        ).status,
      ).toBe(403);
      const bad = await app.handle(
        request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_ALPHA, {
          priority: "urgent",
        }),
      );
      expect(bad.status).toBe(400);
      expect(await bad.json()).toMatchObject({ error: "invalid_priority" });
      expect(await listWorkTasks(ctxA)).toHaveLength(tasksBefore);
      expect(await allHistoryOfA()).toBe(historyBefore);
      expect(await historyOfPqrs(pqrs.id)).toHaveLength(0);
    });

    test("401 without the dev user header, and no task or history row is written", async () => {
      const pqrs = await createPqrs(ctxA, "Sin cabecera de usuario", "PQRS-QUE", "M11");
      const res = await app.handle(
        new Request(`http://localhost/v1/pqrs/${pqrs.id}/work-task`, {
          method: "POST",
          headers: { "x-coproperty-id": DEV_COPROPERTY_A, "content-type": "application/json" },
          body: JSON.stringify({ priority: "high" }),
        }),
      );
      expect(res.status).toBe(401);
      expect((await listWorkTasks(ctxA)).filter((t) => t.source_id === pqrs.id)).toHaveLength(0);
      expect(await historyOfPqrs(pqrs.id)).toHaveLength(0);
    });

    test("accountant and resident get 403, and afterwards no task row and no history row exists for the case", async () => {
      const pqrs = await createPqrs(ctxA, "Humedad en pasillo 3", "PQRS-QUE", "M11");
      for (const user of [DEV_USER_IOTA, DEV_USER_ZETA]) {
        const res = await app.handle(
          request("POST", `/v1/pqrs/${pqrs.id}/work-task`, user, { priority: "routine" }),
        );
        expect(res.status).toBe(403);
      }
      expect((await listWorkTasks(ctxA)).filter((t) => t.source_id === pqrs.id)).toHaveLength(0);
      expect(await historyOfPqrs(pqrs.id)).toHaveLength(0);
    });

    test("POST 400: malformed JSON gives invalid_json and does not echo the body", async () => {
      const pqrs = await createPqrs(ctxA, "Basura acumulada", "PQRS-QUE", "M11");
      const res = await app.handle(
        new Request(`http://localhost/v1/pqrs/${pqrs.id}/work-task`, {
          method: "POST",
          headers: {
            "x-dev-user-id": DEV_USER_ALPHA,
            "x-coproperty-id": DEV_COPROPERTY_A,
            "content-type": "application/json",
          },
          body: '{"priority": "sentinel-raw-pp"',
        }),
      );
      const text = await res.text();
      expect(res.status).toBe(400);
      expect(JSON.parse(text)).toMatchObject({ error: "invalid_json" });
      expect(text).not.toContain("sentinel-raw-pp");
      expect(await historyOfPqrs(pqrs.id)).toHaveLength(0);
    });

    test("POST 400: a non-object body answers invalid_payload and does not echo it", async () => {
      const pqrs = await createPqrs(ctxA, "Cerradura del cuarto de basuras", "PQRS-QUE", "M11");
      for (const raw of ["5", '"sentinel-str-pp"', "null"]) {
        const res = await app.handle(
          new Request(`http://localhost/v1/pqrs/${pqrs.id}/work-task`, {
            method: "POST",
            headers: {
              "x-dev-user-id": DEV_USER_ALPHA,
              "x-coproperty-id": DEV_COPROPERTY_A,
              "content-type": "application/json",
            },
            body: raw,
          }),
        );
        const text = await res.text();
        expect(res.status).toBe(400);
        expect(JSON.parse(text)).toMatchObject({ error: "invalid_payload" });
        expect(text).not.toContain("sentinel-str-pp");
      }
      expect(await historyOfPqrs(pqrs.id)).toHaveLength(0);
    });

    test("POST 400: a missing priority answers invalid_priority and does not echo other values", async () => {
      const pqrs = await createPqrs(ctxA, "Techo con goteras", "PQRS-QUE", "M11");
      const res = await app.handle(
        request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_ALPHA, { note: "sentinel-note-pp" }),
      );
      const text = await res.text();
      expect(res.status).toBe(400);
      expect(JSON.parse(text)).toMatchObject({ error: "invalid_priority" });
      expect(text).not.toContain("sentinel-note-pp");
      expect(await historyOfPqrs(pqrs.id)).toHaveLength(0);
    });

    test("duplicate POST: one created event for the case; the second call (priority emergency) returns the original priority high and due_at null", async () => {
      const pqrs = await createPqrs(ctxA, "Vidrio roto en lobby", "PQRS-QUE", "M11");
      const first = await app.handle(
        request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_ALPHA, { priority: "high" }),
      );
      expect(first.status).toBe(201);
      const second = await app.handle(
        request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_ALPHA, { priority: "emergency" }),
      );
      expect(second.status).toBe(200);
      expect(await second.json()).toMatchObject({
        created: false,
        task: { priority: "high", due_at: null },
      });
      const events = await historyOfPqrs(pqrs.id);
      expect(events.filter((e) => e.eventType === "created")).toHaveLength(1);
    });

    test("unknown PQRS id in the same tenant answers 404 with the same body as another tenant's case", async () => {
      const pqrs = await createPqrs(ctxA, "Avería en ascensor C", "PQRS-QUE", "M11");
      const unknown = await app.handle(
        request("POST", "/v1/pqrs/pqrs-999999/work-task", DEV_USER_ALPHA, { priority: "routine" }),
      );
      const otherTenant = await app.handle(
        request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_BETA, { priority: "routine" }, DEV_COPROPERTY_B),
      );
      expect(unknown.status).toBe(404);
      expect(otherTenant.status).toBe(404);
      expect(await unknown.text()).toBe(await otherTenant.text());
    });

    test("a case routed to M5 answers 422 not_maintenance", async () => {
      const pqrs = await createPqrs(
        ctxA,
        "Ruido en zona común",
        "PQRS-QUE",
        "M5",
      );
      const res = await app.handle(
        request("POST", `/v1/pqrs/${pqrs.id}/work-task`, DEV_USER_ALPHA, {
          priority: "routine",
        }),
      );
      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({ error: "not_maintenance" });
    });

    test("cross-tenant: admin of B gets 404 for A's case and no task is created", async () => {
      const pqrs = await createPqrs(
        ctxA,
        "Avería del portón",
        "PQRS-QUE",
        "M11",
      );
      const res = await app.handle(
        request(
          "POST",
          `/v1/pqrs/${pqrs.id}/work-task`,
          DEV_USER_BETA,
          { priority: "routine" },
          DEV_COPROPERTY_B,
        ),
      );
      expect(res.status).toBe(404);
      expect(
        (await listWorkTasks(ctxA)).filter((t) => t.source_id === pqrs.id),
      ).toHaveLength(0);
    });
  },
);

describe.skipIf(!DB_TESTS)(
  "PATCH /v1/workforce/tasks/:id: staff limits",
  () => {
    beforeAll(ensureAssigneeMembersOfA);
  beforeEach(resetWithEmptyHistory);

    test("staff cannot assign a task (403) even one assigned to itself", async () => {
      const res = await app.handle(
        request("PATCH", "/v1/workforce/tasks/task-002", DEV_USER_THETA, {
          status: "todo",
          assignee_user_id: DEV_USER_THETA,
        }),
      );
      expect(res.status).toBe(403);
    });

    test("staff updates a task only when it is assigned to it; an unassigned task answers 404", async () => {
      const unassigned = await app.handle(
        request("PATCH", "/v1/workforce/tasks/task-002", DEV_USER_THETA, {
          status: "in_progress",
        }),
      );
      expect(unassigned.status).toBe(404);
      await changeWorkTaskStatus(
        ctxA,
        "task-002",
        { status: "todo", assigneeUserId: DEV_USER_THETA },
        "any",
      );
      const assigned = await app.handle(
        request("PATCH", "/v1/workforce/tasks/task-002", DEV_USER_THETA, {
          status: "in_progress",
        }),
      );
      expect(assigned.status).toBe(200);
      expect(await historyOf(ctxA, "task-002")).toHaveLength(2);
    });

    test("staff PATCH of a task assigned to another user answers 404, and status and history are unchanged", async () => {
      await changeWorkTaskStatus(ctxA, "task-002", { status: "todo", assigneeUserId: DEV_USER_IOTA }, "any");
      const historyBefore = (await historyOf(ctxA, "task-002")).length;
      const res = await app.handle(
        request("PATCH", "/v1/workforce/tasks/task-002", DEV_USER_THETA, { status: "in_progress" }),
      );
      expect(res.status).toBe(404);
      expect(await res.json()).toMatchObject({ error: "not_found" });
      const task = (await listWorkTasks(ctxA)).find((t) => t.id === "task-002");
      expect(task).toMatchObject({ status: "todo", assignee_user_id: DEV_USER_IOTA });
      expect(await historyOf(ctxA, "task-002")).toHaveLength(historyBefore);
    });

    test("staff in-scope PATCH with an invalid transition answers 409, not 404 (todo -> done on its own task)", async () => {
      await changeWorkTaskStatus(ctxA, "task-002", { status: "todo", assigneeUserId: DEV_USER_THETA }, "any");
      const res = await app.handle(
        request("PATCH", "/v1/workforce/tasks/task-002", DEV_USER_THETA, { status: "done" }),
      );
      expect(res.status).toBe(409);
      expect(await res.json()).toMatchObject({ error: "invalid_transition" });
      const task = (await listWorkTasks(ctxA)).find((t) => t.id === "task-002");
      expect(task?.status).toBe("todo");
      expect(await historyOf(ctxA, "task-002")).toHaveLength(1);
    });

    test("T-8: staff in tenant B patching A's task gets not_found, and A's status does not leak", async () => {
      // task-003 is in_review under A; in_review -> todo is an invalid move from its real status. Staff of B must get
      // not_found, not invalid_transition, so the answer must not reveal A's status.
      const staffB: TenantContext = {
        userId: DEV_USER_THETA,
        managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
        copropertyId: DEV_COPROPERTY_B,
        roles: [Role.STAFF],
      };
      const result = await changeWorkTaskStatus(staffB, "task-003", { status: "todo" }, "assigned");
      expect(result).toEqual({ ok: false, code: "not_found" });
      expect((await listWorkTasks(ctxA)).find((t) => t.id === "task-003")?.status).toBe("in_review");
    });

    test("a user with no membership in B is refused at the route before the store (403 forbidden_coproperty)", async () => {
      const res = await app.handle(
        request("PATCH", "/v1/workforce/tasks/task-003", DEV_USER_THETA, { status: "todo" }, DEV_COPROPERTY_B),
      );
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_coproperty" });
    });
  },
);

describe.skipIf(!DB_TESTS)(
  "cross-tenant: coproperty B cannot read or write A's history",
  () => {
    beforeAll(ensureAssigneeMembersOfA);
  beforeEach(resetWithEmptyHistory);

    test("T-8: cross-tenant read is empty (B reads no events of A's tasks)", async () => {
      await changeWorkTaskStatus(
        ctxA,
        "task-002",
        { status: "in_progress" },
        "any",
      );
      expect(await historyOf(ctxA, "task-002")).toHaveLength(1);
      expect(await historyOf(ctxB, "task-002")).toHaveLength(0);
    });

    test("WITH CHECK refuses an event inserted under B's scope for A's coproperty", async () => {
      const message = await failureOf(
        withTenantContext(ctxB, (tx) =>
          tx.insert(workTaskEvent).values({
            copropertyId: DEV_COPROPERTY_A,
            workTaskId: "task-002",
            eventType: "status_changed",
            fromStatus: "todo",
            toStatus: "in_progress",
            actorUserId: DEV_USER_BETA,
          }),
        ),
      );
      expect(message).toMatch(/row-level security/);
      expect(await historyOf(ctxA, "task-002")).toHaveLength(0);
    });

    test("B cannot rewrite A's history: the app role holds no UPDATE, so nothing changes", async () => {
    await changeWorkTaskStatus(ctxA, "task-002", { status: "in_progress" }, "any");
    expect(
      await failureOf(withTenantContext(ctxB, (tx) => tx.execute(sql`update "work_task_event" set "actor_user_id" = 'x'`))),
    ).toMatch(/permission denied/);
    expect((await historyOf(ctxA, "task-002"))[0]?.actorUserId).toBe(DEV_USER_ALPHA);
  });
});
