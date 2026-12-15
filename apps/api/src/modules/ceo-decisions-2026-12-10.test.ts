// CEO decisions 2026-12-10 (revocable by Julio), recorded in docs/specs/modulos/M2-acceso-roles.md:
// director writes units, reservations, common areas and work tasks; staff reads units, common areas and
// reservations and gets no task write until work_task has an assignee; the accountant reads approvals and
// rendición status but never votes. Gate checks (403 vs not-403) run before fixtures, so the refusals need
// no database. Allowed paths reach the handler and need TEST_DATABASE_URL (the tenant-rls CI job sets it).
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../tenant/dev-store.ts";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { workTask, workTaskEvent } from "../db/schema.ts";
import { ensureAssigneeMembersOfA } from "./operations/fixture-store.ts";
import { enterOwnerTenantScope } from "../tenant/rls.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

function req(method: string, path: string, user: string, body?: unknown): Request {
  const headers: Record<string, string> = {
    "x-coproperty-id": DEV_COPROPERTY_A,
    "x-dev-user-id": user,
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("CEO 2026-12-10: refusals that need no database", () => {
  test("director cannot vote on an approval (voting stays council-only)", async () => {
    const res = await app.handle(
      req("POST", "/v1/governance/approvals/a-1/vote", DEV_USER_ETA, { vote: "approve" }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("porteria cannot update a work task (director-only write)", async () => {
    const res = await app.handle(
      req("PATCH", "/v1/workforce/tasks/t-1", DEV_USER_DELTA, { status: "done" }),
    );
    expect(res.status).toBe(403);
  });

  test("residente cannot list work tasks", async () => {
    const res = await app.handle(req("GET", "/v1/workforce/tasks", DEV_USER_ZETA));
    expect(res.status).toBe(403);
  });
});

describe("CEO 2026-12-10: staff and accountant refusals that need no database", () => {
  test("staff cannot create a unit", async () => {
    const res = await app.handle(
      req("POST", "/v1/units", DEV_USER_THETA, { unit_code: "301", unit_type: "apartamento" }),
    );
    expect(res.status).toBe(403);
  });

  test("staff cannot create a reservation", async () => {
    // Relative slot (not a fixed calendar date): a hard-coded date turns into a past date
    // and the refusal check would then depend on validation order instead of the role gate.
    const startsAt = new Date(Date.now() + 7 * 86_400_000);
    const endsAt = new Date(startsAt.getTime() + 2 * 3_600_000);
    const res = await app.handle(
      req("POST", "/v1/reservations", DEV_USER_THETA, {
        area_id: "a0000000-0000-4000-8000-000000000001",
        unit_id: "b0000000-0000-4000-8000-000000000001",
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        guest_count: 2,
      }),
    );
    expect(res.status).toBe(403);
  });

  test("staff cannot assign a task (only admin_ph and director assign)", async () => {
    const res = await app.handle(
      req("PATCH", "/v1/workforce/tasks/t-1", DEV_USER_THETA, { status: "done", assignee_user_id: DEV_USER_THETA }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("accountant cannot vote on an approval", async () => {
    const res = await app.handle(
      req("POST", "/v1/governance/approvals/a-1/vote", DEV_USER_IOTA, { vote: "approve" }),
    );
    expect(res.status).toBe(403);
  });

  test("accountant cannot update a work task", async () => {
    const res = await app.handle(
      req("PATCH", "/v1/workforce/tasks/t-1", DEV_USER_IOTA, { status: "done" }),
    );
    expect(res.status).toBe(403);
  });

  test("accountant cannot write units", async () => {
    const res = await app.handle(
      req("POST", "/v1/units", DEV_USER_IOTA, { unit_code: "301", unit_type: "apartamento" }),
    );
    expect(res.status).toBe(403);
  });
});

describe.skipIf(!DB_TESTS)("CEO 2026-12-10: staff and accountant positive cases", () => {
  test("staff lists units, reservations and common areas", async () => {
    expect((await app.handle(req("GET", "/v1/units", DEV_USER_THETA))).status).toBe(200);
    expect((await app.handle(req("GET", "/v1/reservations", DEV_USER_THETA))).status).toBe(200);
    expect((await app.handle(req("GET", "/v1/common-areas", DEV_USER_THETA))).status).toBe(200);
  });

  test("staff cannot read persons or coefficients (not in its read level)", async () => {
    expect((await app.handle(req("GET", "/v1/persons", DEV_USER_THETA))).status).toBe(403);
    expect((await app.handle(req("GET", "/v1/coefficients/current", DEV_USER_THETA))).status).toBe(403);
  });

  test("accountant reads approvals; rendición status passes the role check and is gated by M36 (#543)", async () => {
    expect((await app.handle(req("GET", "/v1/governance/approvals", DEV_USER_IOTA))).status).toBe(200);
    // Rendición (M32) completes only with an approved M36 flow (#543): the seeded M32 approval is still
    // pending, so the role check passes and the gate answers 409 signature_not_completed.
    const rendicion = await app.handle(req("GET", "/v1/governance/rendicion-status", DEV_USER_IOTA));
    expect(rendicion.status).toBe(409);
    expect(((await rendicion.json()) as { error: string }).error).toBe("signature_not_completed");
  });
});

describe.skipIf(!DB_TESTS)("CEO 2026-12-10: staff updates only tasks assigned to it (RLS-scoped write)", () => {
  const ASSIGNED = "t-ceo-assigned";
  const FREE = "t-ceo-free";

  beforeAll(ensureAssigneeMembersOfA);

  // Cleanup (RF-100, #372): the two tasks below are this file's own rows in the shared dev coproperty;
  // delete them so a persistent test database does not accumulate them across runs. The assignee
  // memberships seeded by ensureAssigneeMembersOfA stay: other suites rely on the same dev bonds.
  afterAll(async () => {
    await db.transaction(async (tx) => {
      await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
      // work_task_event is append-only (migration 0105) and references the tasks (RESTRICT), so its
      // trigger is disabled for this scoped delete and re-enabled right after — the same pattern
      // resetOperationsFixtures uses for the append-only tables it clears.
      await tx.execute(sql`ALTER TABLE "work_task_event" DISABLE TRIGGER "work_task_event_append_only"`);
      try {
        await tx.delete(workTaskEvent).where(
          and(eq(workTaskEvent.copropertyId, DEV_COPROPERTY_A), inArray(workTaskEvent.workTaskId, [ASSIGNED, FREE])),
        );
        await tx.delete(workTask).where(
          and(eq(workTask.copropertyId, DEV_COPROPERTY_A), inArray(workTask.id, [ASSIGNED, FREE])),
        );
      } finally {
        await tx.execute(sql`ALTER TABLE "work_task_event" ENABLE TRIGGER "work_task_event_append_only"`);
      }
    });
  });
  beforeEach(async () => {
    await db.transaction(async (tx) => {
      await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
      await tx
        .insert(workTask)
        .values([
          { id: ASSIGNED, copropertyId: DEV_COPROPERTY_A, title: "Revisar bomba", status: "todo", priority: "routine", sourceType: "manual" },
          { id: FREE, copropertyId: DEV_COPROPERTY_A, title: "Limpiar lobby", status: "todo", priority: "routine", sourceType: "manual" },
        ])
        .onConflictDoUpdate({ target: [workTask.copropertyId, workTask.id], set: { status: "todo", assigneeUserId: null } });
    });
  });

  test("director assigns a task to staff, and staff updates it", async () => {
    const assign = await app.handle(
      req("PATCH", `/v1/workforce/tasks/${ASSIGNED}`, DEV_USER_ETA, { status: "todo", assignee_user_id: DEV_USER_THETA }),
    );
    expect(assign.status).toBe(200);
    const update = await app.handle(
      req("PATCH", `/v1/workforce/tasks/${ASSIGNED}`, DEV_USER_THETA, { status: "in_progress" }),
    );
    expect(update.status).toBe(200);
    expect(await update.json()).toMatchObject({ task: { status: "in_progress", assignee_user_id: DEV_USER_THETA } });
  });

  test("staff gets 404 on a task that is not assigned to it", async () => {
    const res = await app.handle(
      req("PATCH", `/v1/workforce/tasks/${FREE}`, DEV_USER_THETA, { status: "done" }),
    );
    expect(res.status).toBe(404);
  });
});

describe.skipIf(!DB_TESTS)("CEO 2026-12-10: director passes the role gate", () => {
  test("director can list units", async () => {
    const res = await app.handle(req("GET", "/v1/units", DEV_USER_ETA));
    expect(res.status).not.toBe(403);
  });

  test("director can list reservations and common areas", async () => {
    expect((await app.handle(req("GET", "/v1/reservations", DEV_USER_ETA))).status).not.toBe(403);
    expect((await app.handle(req("GET", "/v1/common-areas", DEV_USER_ETA))).status).not.toBe(403);
  });

  test("director can list and update work tasks", async () => {
    expect((await app.handle(req("GET", "/v1/workforce/tasks", DEV_USER_ETA))).status).not.toBe(403);
    const patch = await app.handle(
      req("PATCH", "/v1/workforce/tasks/t-1", DEV_USER_ETA, { status: "done" }),
    );
    expect(patch.status).not.toBe(403);
  });
});

// Staff and accountant have no dev-store user yet. Their cases (staff reads units, common areas and
// reservations, staff PATCH refused; accountant reads approvals and rendición, accountant vote refused)
// need a seeded user under TEST_DATABASE_URL, so they are tracked as a gap in the M2 matrix rather than
// faked here.
