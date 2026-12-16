// D-3 / RN-10: a PQRS routed to M11 creates one maintenance task, under concurrency too, and coproperty B cannot
// create a task from A's case. INSERT on work_task for gestiaph_app comes from migration 0105.
// Runs only when TEST_DATABASE_URL is set, like the other Postgres suites.
import { beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { workTask, workTaskEvent } from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  changePqrsStatus,
  createPqrs,
  createTaskFromPqrs,
  listWorkTasks,
} from "./store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI !== undefined || process.env.REQUIRE_DB !== undefined)) {
  throw new Error("work-task-pqrs-source.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}
const app = createApp();

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);

async function tasksFromCase(pqrsId: string) {
  return (await listWorkTasks(ctxA)).filter((t) => t.source_type === "pqrs" && t.source_id === pqrsId);
}

/** Every history row of the task created for a case, read as coproperty A. */
async function historyOfCaseTask(pqrsId: string) {
  const [task] = await tasksFromCase(pqrsId);
  if (!task) return [];
  return withTenantContext(ctxA, (tx) =>
    tx
      .select()
      .from(workTaskEvent)
      .where(sql`${workTaskEvent.workTaskId} = ${task.id}`),
  );
}

/** POST /v1/pqrs/:id/work-task as admin_ph of coproperty A. */
function postWorkTask(pqrsId: string): Request {
  return new Request(`http://localhost/v1/pqrs/${pqrsId}/work-task`, {
    method: "POST",
    headers: {
      "x-dev-user-id": DEV_USER_ALPHA,
      "x-coproperty-id": DEV_COPROPERTY_A,
      "content-type": "application/json",
    },
    body: JSON.stringify({ priority: "high" }),
  });
}

describe.skipIf(!DB_TESTS)("D-3: PQRS routed to M11 creates its maintenance task", () => {
  beforeEach(resetOperationsFixtures);

  test("T-4: task created with source_type=pqrs", async () => {
    const pqrs = await createPqrs(ctxA, "Filtración en garaje N2", "PQRS-QUE", "M11");
    const result = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high" });
    expect(result.ok && result.created).toBe(true);
    const [task] = await tasksFromCase(pqrs.id);
    expect(task).toMatchObject({ source_type: "pqrs", source_id: pqrs.id, status: "todo", priority: "high" });
  });

  test("the title carries the radicado number, not the subject (the subject may hold personal data)", async () => {
    const pqrs = await createPqrs(ctxA, "Vecino 1204 con filtración", "PQRS-QUE", "M11");
    await createTaskFromPqrs(ctxA, pqrs.id, { priority: "routine" });
    const [task] = await tasksFromCase(pqrs.id);
    expect(task?.title).toBe(`Atender PQRS radicado ${pqrs.radicado_number}`);
    expect(task?.title).not.toContain("1204");
  });

  test("T-4 (endpoint): radicar não cria tarefa; POST work-task cria a tarefa com source_type=pqrs (201)", async () => {
    const pqrs = await createPqrs(ctxA, "Filtración en garaje N2 (endpoint)", "PQRS-QUE", "M11");
    expect(await tasksFromCase(pqrs.id)).toHaveLength(0);

    const res = await app.handle(postWorkTask(pqrs.id));
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ created: true, task: { source_type: "pqrs", source_id: pqrs.id } });
    expect(await tasksFromCase(pqrs.id)).toHaveLength(1);
  });

  test("T-5: duplicate PQRS yields no second task (asking again returns the existing task, RN-10)", async () => {
    const pqrs = await createPqrs(ctxA, "Ascensor torre B detenido", "PQRS-QUE", "M11");
    const first = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "routine" });
    const second = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "routine" });
    expect(first.ok && first.created).toBe(true);
    expect(second.ok && second.created).toBe(false);
    expect(await tasksFromCase(pqrs.id)).toHaveLength(1);
  });

  test("T-5: duplicate PQRS yields no second task under concurrency (two simultaneous requests, RN-10)", async () => {
    const pqrs = await createPqrs(ctxA, "Fuga de agua en piso 5", "PQRS-QUE", "M11");
    const results = await Promise.all([
      createTaskFromPqrs(ctxA, pqrs.id, { priority: "emergency" }),
      createTaskFromPqrs(ctxA, pqrs.id, { priority: "emergency" }),
    ]);
    const created = results.filter((r) => r.ok && r.created);
    expect(created).toHaveLength(1);
    expect(await tasksFromCase(pqrs.id)).toHaveLength(1);
  });

  test("a case routed to M5 yields no task", async () => {
    const pqrs = await createPqrs(ctxA, "Ruido en zona común", "PQRS-QUE", "M5");
    expect(await createTaskFromPqrs(ctxA, pqrs.id, { priority: "routine" })).toEqual({ ok: false, code: "not_maintenance" });
    expect(await tasksFromCase(pqrs.id)).toHaveLength(0);
  });

  test("an unknown case answers pqrs_not_found", async () => {
    expect(await createTaskFromPqrs(ctxA, "pqrs-999999", { priority: "routine" })).toEqual({
      ok: false,
      code: "pqrs_not_found",
    });
  });

  test("cross-tenant: B cannot create a task from A's case, and A gets no extra task", async () => {
    const pqrs = await createPqrs(ctxA, "Avería del portón", "PQRS-QUE", "M11");
    expect(await createTaskFromPqrs(ctxB, pqrs.id, { priority: "routine" })).toEqual({
      ok: false,
      code: "pqrs_not_found",
    });
    expect(await tasksFromCase(pqrs.id)).toHaveLength(0);
  });
});

describe.skipIf(!DB_TESTS)("closed PQRS cannot start new maintenance work (M5 RN-6, M11 D-3)", () => {
  beforeEach(resetOperationsFixtures);

  test("POST work-task for a closed PQRS gives 409 pqrs_closed and creates no task", async () => {
    const pqrs = await createPqrs(ctxA, "Gotera en el hall de acceso", "PQRS-QUE", "M11");
    expect((await changePqrsStatus(ctxA, pqrs.id, "closed")).ok).toBe(true);

    expect(await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high" })).toEqual({ ok: false, code: "pqrs_closed" });
    const res = await app.handle(postWorkTask(pqrs.id));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "pqrs_closed" });

    expect(await tasksFromCase(pqrs.id)).toHaveLength(0);
    expect(await listWorkTasks(ctxA)).not.toContainEqual(expect.objectContaining({ source_id: pqrs.id }));
    expect(await historyOfCaseTask(pqrs.id)).toHaveLength(0);
  });

  test("POST work-task for a closed PQRS that already has a task still answers 200 with created false", async () => {
    const pqrs = await createPqrs(ctxA, "Fuga en tubería del sótano", "PQRS-QUE", "M11");
    const first = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high" });
    expect(first.ok && first.created).toBe(true);
    expect((await changePqrsStatus(ctxA, pqrs.id, "closed")).ok).toBe(true);

    const res = await app.handle(postWorkTask(pqrs.id));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ created: false, task: { source_id: pqrs.id } });
    expect(await tasksFromCase(pqrs.id)).toHaveLength(1);
    expect(await historyOfCaseTask(pqrs.id)).toHaveLength(1);
  });
  test("a manual task id cannot collide with a task created from PQRS", async () => {
    const pqrs = await createPqrs(ctxA, "Identificador de tarea manual", "PQRS-QUE", "M11");
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.insert(workTask).values({
        id: `task-${pqrs.id}`,
        copropertyId: DEV_COPROPERTY_A,
        title: "Tarea manual con identificador coincidente",
        status: "todo",
        priority: "routine",
        sourceType: "manual",
      });
    });

    const result = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high" });
    expect(result.ok && result.created).toBe(true);
    expect(result.ok && result.task.id).not.toBe(`task-${pqrs.id}`);
    expect(await tasksFromCase(pqrs.id)).toHaveLength(1);
    expect(await historyOfCaseTask(pqrs.id)).toHaveLength(1);
    const response = await app.handle(postWorkTask(pqrs.id));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ created: false, task: { source_id: pqrs.id } });
  });
  test("only pqrs_id identifies an existing task for idempotency", async () => {
    const pqrs = await createPqrs(ctxA, "PQRS con vínculo pendiente", "PQRS-QUE", "M11");
    const unlinkedTaskId = crypto.randomUUID();
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.insert(workTask).values({
        id: unlinkedTaskId,
        copropertyId: DEV_COPROPERTY_A,
        title: "Tarea sin vínculo único",
        status: "todo",
        priority: "routine",
        sourceType: "pqrs",
        sourceId: pqrs.id,
        pqrsId: null,
      });
    });

    const result = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high" });
    expect(result.ok && result.created).toBe(true);
    expect(result.ok && result.task.id).not.toBe(unlinkedTaskId);
  });
});
