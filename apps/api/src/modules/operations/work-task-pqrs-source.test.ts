// D-3 / RN-10: a PQRS routed to M11 creates one maintenance task, under concurrency too, and coproperty B cannot
// create a task from A's case. INSERT on work_task for gestiaph_app comes from migration 0066.
// Runs only when TEST_DATABASE_URL is set, like the other Postgres suites.
import { beforeEach, describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { createPqrs, createTaskFromPqrs, listWorkTasks, resetOperationsFixtures } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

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
