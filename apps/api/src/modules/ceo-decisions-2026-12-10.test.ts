// CEO decisions 2026-12-10 (revocable by Julio), recorded in docs/specs/modulos/M2-acceso-roles.md:
// director writes units, reservations, common areas and work tasks; staff reads units, common areas and
// reservations and gets no task write until work_task has an assignee; the accountant reads approvals and
// rendición status but never votes. Gate checks (403 vs not-403) run before fixtures, so the refusals need
// no database. Allowed paths reach the handler and need TEST_DATABASE_URL (the tenant-rls CI job sets it).
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../tenant/dev-store.ts";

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
