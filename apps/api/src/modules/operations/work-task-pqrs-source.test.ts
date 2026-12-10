// D-3 / RN-10: a PQRS routed to M11 creates one maintenance task, under concurrency too, and coproperty B cannot
// create a task from A's case. These writes need INSERT on work_task for gestiaph_app, which migration 0013 does not
// grant. The suite therefore runs only when that grant exists (checked with has_table_privilege), so the default run
// skips it. To run it on a local database, apply by hand: GRANT INSERT ON "work_task" TO "gestiaph_app";
import { beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { createPqrs, createTaskFromPqrs, listWorkTasks, resetOperationsFixtures } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

async function hasInsertGrant(): Promise<boolean> {
  if (!DB_TESTS) return false;
  const rows = (await db.execute(
    sql`select has_table_privilege('gestiaph_app', 'work_task', 'INSERT') as ok`,
  )) as unknown as Array<{ ok: boolean }>;
  return rows[0]?.ok === true;
}

const INSERT_GRANTED = await hasInsertGrant();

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

describe.skipIf(!INSERT_GRANTED)("D-3: PQRS routed to M11 creates its maintenance task", () => {
  beforeEach(resetOperationsFixtures);

  test("a maintenance case yields a task whose source is the case", async () => {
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

  test("RN-10: asking again for the same case returns the existing task, never a second one", async () => {
    const pqrs = await createPqrs(ctxA, "Ascensor torre B detenido", "PQRS-QUE", "M11");
    const first = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "routine" });
    const second = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "routine" });
    expect(first.ok && first.created).toBe(true);
    expect(second.ok && second.created).toBe(false);
    expect(await tasksFromCase(pqrs.id)).toHaveLength(1);
  });

  test("RN-10 under concurrency: two simultaneous requests create exactly one task", async () => {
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
