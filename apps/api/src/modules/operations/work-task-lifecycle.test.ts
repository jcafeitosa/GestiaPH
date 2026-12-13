// M11 work task lifecycle against Postgres: the state machine wired into PATCH, the 400/404/409 answers of the route,
// and cross-tenant isolation of writes. Needs only the grants of migrations 0013 and 0030 (UPDATE status and assignee).
// Runs only when TEST_DATABASE_URL is set; the 400, 401 and 403 gates run before the database and need none.
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role, type RoleId } from "../../auth/roles.ts";
import { workTaskEvent } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { changeWorkTaskStatus, listWorkTasks } from "./store.ts";
import { ensureAssigneeMembersOfA, resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI !== undefined || process.env.REQUIRE_DB !== undefined)) {
  throw new Error("work-task-lifecycle.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}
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

/** A PATCH with a raw (possibly malformed) body, so the JSON parser is what gets tested. */
function patchRaw(user: string, taskId: string, raw: string): Request {
  return new Request(`http://localhost/v1/workforce/tasks/${taskId}`, {
    method: "PATCH",
    headers: {
      "x-dev-user-id": user,
      "x-coproperty-id": DEV_COPROPERTY_A,
      "content-type": "application/json",
    },
    body: raw,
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

/** The history rows of one task, read as coproperty A (RLS applies to the read). */
async function eventsOf(taskId: string) {
  return withTenantContext(ctxFor(DEV_COPROPERTY_A), (tx) =>
    tx
      .select()
      .from(workTaskEvent)
      .where(sql`${workTaskEvent.workTaskId} = ${taskId}`)
      .orderBy(workTaskEvent.seq),
  );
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

  test("T-9: porteria cannot PATCH: 403 before the body is read", async () => {
    const res = await app.handle(patch(DEV_USER_DELTA, "task-002", { status: "closed" }));
    expect(res.status).toBe(403);
  });
});

describe("authentication and body gates on PATCH (no database needed)", () => {
  test("PATCH without the dev user header answers 401", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/workforce/tasks/task-002", {
        method: "PATCH",
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "content-type": "application/json" },
        body: JSON.stringify({ status: "in_progress" }),
      }),
    );
    expect(res.status).toBe(401);
  });

  test("malformed JSON answers 400 invalid_json and does not echo the body", async () => {
    const res = await app.handle(patchRaw(DEV_USER_ALPHA, "task-002", '{"status": "sentinel-raw-qq"'));
    const text = await res.text();
    expect(res.status).toBe(400);
    expect(JSON.parse(text)).toMatchObject({ error: "invalid_json" });
    expect(text).not.toContain("sentinel-raw-qq");
  });

  test("a non-object JSON body answers 400 invalid_payload and does not echo it", async () => {
    const res = await app.handle(patchRaw(DEV_USER_ALPHA, "task-002", '"sentinel-str-qq"'));
    const text = await res.text();
    expect(res.status).toBe(400);
    expect(JSON.parse(text)).toMatchObject({ error: "invalid_payload" });
    expect(text).not.toContain("sentinel-str-qq");
  });

  test("a null or array JSON body answers 400, never 500", async () => {
    for (const raw of ["null", "[]"]) {
      const res = await app.handle(patchRaw(DEV_USER_ALPHA, "task-002", raw));
      expect(res.status).toBe(400);
    }
  });

  test("assignee_user_id of a non-string type answers 400 invalid_payload and does not echo the value", async () => {
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "todo", assignee_user_id: 424242 }));
    const text = await res.text();
    expect(res.status).toBe(400);
    expect(JSON.parse(text)).toMatchObject({ error: "invalid_payload" });
    expect(text).not.toContain("424242");
  });
});

/**
 * The assignee check reads memberships under RLS (store.ts, selectMembership). The dev seed does not write the dev-store
 * members THETA and IOTA to the database, so they are inserted here as members of coproperty A (idempotent).
 */

describe.skipIf(!DB_TESTS)("T-2 and RN-6 through the PATCH route", () => {
  beforeAll(ensureAssigneeMembersOfA);
  beforeEach(resetWithEmptyHistory);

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
    expect(await statusOf("task-002")).toBe("done");
    const statusEvents = (await eventsOf("task-002")).filter((e) => e.eventType === "status_changed");
    expect(statusEvents).toHaveLength(3);
  });

  test("T-6: invalid transition gives 409 (todo -> done) and leaves the stored status and history unchanged", async () => {
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "done" }));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "invalid_transition" });
    expect(await statusOf("task-002")).toBe("todo");
    expect(await eventsOf("task-002")).toHaveLength(0);
  });

  test("T-6: invalid transition gives 409 (a done task cannot go back to todo, row unchanged)", async () => {
    await app.handle(patch(DEV_USER_ALPHA, "task-001", { status: "in_review" }));
    await app.handle(patch(DEV_USER_ALPHA, "task-001", { status: "done" }));
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-001", { status: "todo" }));
    expect(res.status).toBe(409);
    expect(await statusOf("task-001")).toBe("done");
  });

  test("todo -> blocked answers 200 with one history row; blocked -> done answers 409; blocked -> in_progress answers 200", async () => {
    const toBlocked = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "blocked" }));
    expect(toBlocked.status).toBe(200);
    expect(await toBlocked.json()).toMatchObject({ task: { id: "task-002", status: "blocked" } });
    expect(await eventsOf("task-002")).toHaveLength(1);

    const toDone = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "done" }));
    expect(toDone.status).toBe(409);
    expect(await toDone.json()).toMatchObject({ error: "invalid_transition" });
    expect(await statusOf("task-002")).toBe("blocked");
    expect(await eventsOf("task-002")).toHaveLength(1);

    const back = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "in_progress" }));
    expect(back.status).toBe(200);
    expect(await statusOf("task-002")).toBe("in_progress");
    expect(await eventsOf("task-002")).toHaveLength(2);
  });

  test("two concurrent PATCHes from the same starting status: one 200, one 409, one status_changed event", async () => {
    const [a, b] = await Promise.all([
      app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "in_progress" })),
      app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "in_progress" })),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    const loserBody = (await loser.json()) as { error: string };
    expect(["conflict", "invalid_transition"]).toContain(loserBody.error);
    expect(await statusOf("task-002")).toBe("in_progress");
    const statusEvents = (await eventsOf("task-002")).filter((e) => e.eventType === "status_changed");
    expect(statusEvents).toHaveLength(1);
  });

  test("two concurrent assignment-only PATCHes: one 200, one 409, one history event", async () => {
    const [a, b] = await Promise.all([
      app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "todo", assignee_user_id: DEV_USER_THETA })),
      app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "todo", assignee_user_id: DEV_USER_IOTA })),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const statusEvents = (await eventsOf("task-002")).filter((e) => e.eventType === "status_changed");
    expect(statusEvents).toHaveLength(1);
  });

  test("the same status with an assignee change passes the transition rule", async () => {
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "todo", assignee_user_id: DEV_USER_THETA }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ task: { status: "todo", assignee_user_id: DEV_USER_THETA } });
  });

  test("a done task cannot be reopened through PATCH (forward-only; reopening is reserved to the resident, RN-6)", async () => {
    for (const to of ["in_progress", "in_review", "done"]) {
      expect((await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: to }))).status).toBe(200);
    }
    const reopen = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "in_progress" }));
    expect(reopen.status).toBe(409);
    expect(await reopen.json()).toMatchObject({ error: "invalid_transition" });
    expect(await statusOf("task-002")).toBe("done");
    expect((await eventsOf("task-002")).filter((e) => e.eventType === "status_changed")).toHaveLength(3);
  });

  test("PATCH with an assignee that is not a member of the copropiedad gives 400 invalid_assignee and changes nothing", async () => {
    for (const assignee of ["nobody-xyz", DEV_USER_BETA]) {
      const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "in_progress", assignee_user_id: assignee }));
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: "invalid_assignee" });
    }
    expect(await statusOf("task-002")).toBe("todo");
    const task = (await listWorkTasks(ctxFor(DEV_COPROPERTY_A))).find((t) => t.id === "task-002");
    expect(task?.assignee_user_id).toBeNull();
    expect(await eventsOf("task-002")).toHaveLength(0);
  });

  test("PATCH with a member assignee (DEV_USER_IOTA) succeeds and persists the assignee", async () => {
    const res = await app.handle(patch(DEV_USER_ALPHA, "task-002", { status: "in_progress", assignee_user_id: DEV_USER_IOTA }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      task: { id: "task-002", status: "in_progress", assignee_user_id: DEV_USER_IOTA },
    });
    const stored = (await listWorkTasks(ctxFor(DEV_COPROPERTY_A))).find((t) => t.id === "task-002");
    expect(stored).toMatchObject({ status: "in_progress", assignee_user_id: DEV_USER_IOTA });
    const events = await eventsOf("task-002");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ fromAssigneeUserId: null, toAssigneeUserId: DEV_USER_IOTA });
  });
});

describe.skipIf(!DB_TESTS)("T-9 and the PATCH role gate: a refused write leaves the stored status unchanged", () => {
  beforeEach(resetWithEmptyHistory);

  test("T-9: porteria cannot PATCH (the stored status is unchanged)", async () => {
    const res = await app.handle(patch(DEV_USER_DELTA, "task-002", { status: "in_progress" }));
    expect(res.status).toBe(403);
    expect(await statusOf("task-002")).toBe("todo");
    expect(await eventsOf("task-002")).toHaveLength(0);
  });

  test("accountant and resident get 403 on PATCH and the stored status is unchanged", async () => {
    for (const user of [DEV_USER_IOTA, DEV_USER_ZETA]) {
      const res = await app.handle(patch(user, "task-002", { status: "in_progress" }));
      expect(res.status).toBe(403);
    }
    expect(await statusOf("task-002")).toBe("todo");
    expect(await eventsOf("task-002")).toHaveLength(0);
  });
});

describe.skipIf(!DB_TESTS)("cross-tenant: coproperty B cannot change A's task", () => {
  beforeEach(resetWithEmptyHistory);

  test("T-8: cross-tenant read is empty (B lists no tasks of A)", async () => {
    expect((await listWorkTasks(ctxFor(DEV_COPROPERTY_A))).length).toBeGreaterThan(0);
    const bTasks = await listWorkTasks(ctxFor(DEV_COPROPERTY_B, DEV_USER_BETA));
    expect(bTasks).toEqual([]);
  });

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

// QA P2 (2026-12-11): GET /v1/workforce/tasks is covered at the route, not only at the store.
function listTasks(user: string | null, copropertyId = DEV_COPROPERTY_A): Request {
  const headers: Record<string, string> = { "x-coproperty-id": copropertyId };
  if (user !== null) headers["x-dev-user-id"] = user;
  return new Request("http://localhost/v1/workforce/tasks", { method: "GET", headers });
}

describe("GET /v1/workforce/tasks gates (no database needed)", () => {
  test("GET without the dev user header answers 401", async () => {
    const res = await app.handle(listTasks(null));
    expect(res.status).toBe(401);
  });

  test("accountant and resident get 403 forbidden_role on GET", async () => {
    for (const user of [DEV_USER_IOTA, DEV_USER_ZETA]) {
      const res = await app.handle(listTasks(user));
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    }
  });
});

describe.skipIf(!DB_TESTS)("GET /v1/workforce/tasks is tenant scoped (route)", () => {
  beforeEach(resetWithEmptyHistory);

  test("admin of A lists A's tasks, including task-002", async () => {
    const res = await app.handle(listTasks(DEV_USER_ALPHA, DEV_COPROPERTY_A));
    expect(res.status).toBe(200);
    const ids = ((await res.json()) as { items: Array<{ id: string }> }).items.map((t) => t.id);
    expect(ids).toContain("task-002");
  });

  test("T-8 through the route: admin of B gets an empty list, not A's tasks", async () => {
    const res = await app.handle(listTasks(DEV_USER_BETA, DEV_COPROPERTY_B));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [] });
  });
});
