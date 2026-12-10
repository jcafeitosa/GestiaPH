// M11 work task lifecycle against Postgres: the state machine wired into PATCH, the 400/404/409 answers of the route,
// and cross-tenant isolation of writes. Needs only the grants of migrations 0013 and 0030 (UPDATE status and assignee).
// Runs only when TEST_DATABASE_URL is set; the 400 and 403 gates run before the database and need none.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { Role, type RoleId } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_THETA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { changeWorkTaskStatus, listWorkTasks, resetOperationsFixtures } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

function patch(user: string, taskId: string, body: unknown, copropertyId = DEV_COPROPERTY_A): Request {
  return new Request(`http://localhost/v1/workforce/tasks/${taskId}`, {
    method: "PATCH",
    headers: {
      "x-dev-user-id": user,
      "x-coproperty-id": copropertyId,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

const ctxFor = (copropertyId: string, userId: string = DEV_USER_ALPHA, roles: RoleId[] = [Role.ADMIN_PH]): TenantContext => ({
  userId,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles,
});

async function statusOf(taskId: string): Promise<string | undefined> {
  return (await listWorkTasks(ctxFor(DEV_COPROPERTY_A))).find((t) => t.id === taskId)?.status;
}

describe("T-1: PATCH with a status outside the enum (no database needed)", () => {
  test("admin gets 400 invalid_status for an unknown status", async () => {
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "closed" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_status" });
  });

  test("a missing status gets 400 invalid_status", async () => {
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { assignee_user_id: null }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_status" });
  });

  test("porteria is refused with 403 before the body is read", async () => {
    const res = await app.handle(patch(DEV_USER_DELTA, "task-002", { status: "closed" }));
    expect(res.status).toBe(403);
  });
});

describe.skipIf(!DB_TESTS)("T-2 and RN-6 through the PATCH route", () => {
  beforeEach(resetOperationsFixtures);

  test("T-2: an unknown task id answers 404 not_found", async () => {
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-does-not-exist", { status: "in_progress" }));
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: "not_found" });
  });

  test("a valid move todo -> in_progress -> in_review -> done answers 200 at each step", async () => {
    for (const to of ["in_progress", "in_review", "done"]) {
      const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: to }));
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ task: { id: "task-002", status: to } });
    }
  });

  test("an invalid move todo -> done answers 409 and leaves the stored status unchanged", async () => {
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "done" }));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "invalid_transition" });
    expect(await statusOf("task-002")).toBe("todo");
  });

  test("a done task cannot be sent back to todo (409, row unchanged)", async () => {
    await app.handle(patch(DEV_USER_ALPHA, "task-001", { status: "in_review" }));
    await app.handle(patch(DEV_USER_ALPHA, "task-001", { status: "done" }));
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-001", { status: "todo" }));
    expect(res.status).toBe(409);
    expect(await statusOf("task-001")).toBe("done");
  });

  test("the same status with an assignee change passes the transition rule", async () => {
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "todo", assignee_user_id: DEV_USER_THETA }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ task: { status: "todo", assignee_user_id: DEV_USER_THETA } });
  });
});

describe.skipIf(!DB_TESTS)("cross-tenant: coproperty B cannot change A's task", () => {
  beforeEach(resetOperationsFixtures);

  test("through the route, B gets 404 and A's status does not move", async () => {
    // DEV_USER_BETA is admin_ph of coproperty B only; its request reaches the store with B's scope.
    const res = await app.handle(patch(DEV_USER_BETA, "task-002", { status: "in_progress" }, DEV_COPROPERTY_B));
    expect(res.status).toBe(404);
    expect(await statusOf("task-002")).toBe("todo");
  });

  test("through the store, B's assignment of A's task changes nothing", async () => {
    const result = await changeWorkTaskStatus(
      ctxFor(DEV_COPROPERTY_B),
      "task-002",
      { status: "in_progress", assigneeUserId: DEV_USER_THETA },
      "any",
    );
    expect(result).toEqual({ ok: false, code: "not_found" });
    const a = (await listWorkTasks(ctxFor(DEV_COPROPERTY_A))).find((t) => t.id === "task-002");
    expect(a).toMatchObject({ status: "todo", assignee_user_id: null });
  });

  test("the transition check does not leak A's status to B: B sees not_found, not invalid_transition", async () => {
    // task-001 is in_progress under A. A move that would be invalid from its real status must still answer not_found for B.
    const result = await changeWorkTaskStatus(ctxFor(DEV_COPROPERTY_B), "task-001", { status: "todo" }, "any");
    expect(result).toEqual({ ok: false, code: "not_found" });
  });
});
