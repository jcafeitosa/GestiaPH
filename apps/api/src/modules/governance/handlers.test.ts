// M2 T-4: governance handlers answer 403 forbidden_role to roles outside their allow-list.
// The gate runs before any dev fixture is read, so no database is needed.
import { beforeEach, describe, expect, test } from "bun:test";
import { probeProductionApp } from "../../../test/prod-child.ts";
import { createApp } from "../../app.ts";
import { approvalsListResponse } from "./handlers.ts";
import { Role } from "../../auth/roles.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_ETA,
  DEV_USER_IOTA,
  DEV_USER_KAPPA,
  DEV_USER_LAMBDA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();

function req(method: string, path: string, user: string): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": user },
  });
}

describe("GET approvals response builder (unit; not an HTTP route test)", () => {
  const approvals = [
    {
      id: "appr-001",
      copropertyId: DEV_COPROPERTY_A,
      title: "Reparar ascensor",
      amountMinor: 100_000,
      quorum: "double" as const,
      votes_required: 3,
      votes_cast: 1,
      status: "pending" as const,
      module_ref: "M36" as const,
      mode: "DUAL" as const,
      order: "sequential" as const,
      subject_type: null,
      subject_id: null,
    },
  ];

  test("builds the voting-capable response for a council voter and preserves the item list", async () => {
    const res = approvalsListResponse({ items: approvals, next_cursor: null }, [Role.CONSEJERO]);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: approvals, next_cursor: null, can_vote: true });
  });

  test("builds a read-only response for a secretary and preserves the item list", async () => {
    const res = approvalsListResponse({ items: approvals, next_cursor: null }, [Role.SECRETARIO_CONSEJO]);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: approvals, next_cursor: null, can_vote: false });
  });
});

describe("M2 T-4: governance handlers answer 403 forbidden_role", () => {
  // Allowed: council shell, admin_ph, revisor_fiscal.
  test("residente gets 403 forbidden_role on GET /v1/governance/approvals", async () => {
    const res = await app.handle(
      req("GET", "/v1/governance/approvals", DEV_USER_ZETA),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("residente gets 403 forbidden_role on GET /v1/governance/rendicion-status", async () => {
    const res = await app.handle(
      req("GET", "/v1/governance/rendicion-status", DEV_USER_ZETA),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  // Allowed: council shell only. admin_ph reads approvals but cannot vote.
  test("admin_ph gets 403 forbidden_role on POST /v1/governance/approvals/:id/vote", async () => {
    const res = await app.handle(
      req("POST", "/v1/governance/approvals/ap-1/vote", DEV_USER_ALPHA),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("porteria gets 403 forbidden_role on POST /v1/governance/approvals/:id/vote", async () => {
    const res = await app.handle(
      req("POST", "/v1/governance/approvals/ap-1/vote", DEV_USER_DELTA),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });
});

describe("RF-170 (#442): denial per role on every governance route (central permission matrix)", () => {
  // The role gate runs before any body parse or DB read, so 403 needs no database.
  const deniedRead: Array<[string, string]> = [
    ["residente", DEV_USER_ZETA],
    ["porteria", DEV_USER_DELTA],
    ["staff", DEV_USER_THETA],
    ["supervisor_seguridad", DEV_USER_KAPPA],
    // director belongs to the management company, not to the coproperty council shell.
    ["director", DEV_USER_ETA],
  ];
  const deniedCreate: Array<[string, string]> = [
    ...deniedRead,
    ["revisor_fiscal", DEV_USER_EPSILON],
    ["accountant", DEV_USER_IOTA],
  ];
  const deniedVote: Array<[string, string]> = [
    ...deniedCreate,
    ["admin_ph", DEV_USER_ALPHA],
    // secretario_consejo reads the shell and drafts, but never votes (M36 matriz).
    ["secretario_consejo", DEV_USER_LAMBDA],
  ];

  test.each(deniedRead)("GET /v1/governance/approvals denies %s with 403 forbidden_role", async (_role, user) => {
    const res = await app.handle(req("GET", "/v1/governance/approvals", user));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test.each(deniedRead)("GET /v1/governance/rendicion-status denies %s with 403 forbidden_role", async (_role, user) => {
    const res = await app.handle(req("GET", "/v1/governance/rendicion-status", user));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  // POST create / approval-requests run inside runInRequestTx, so their denial is covered under
  // Postgres in approval-subject-db.test.ts; the gate itself is pinned by the matrix snapshot test.
  test.each(deniedVote)("POST /v1/governance/approvals/:id/vote denies %s with 403 forbidden_role", async (_role, user) => {
    const res = await app.handle(req("POST", "/v1/governance/approvals/ap-1/vote", user));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });
});

describe("persistence outside development", () => {
  test("approvals are served from Postgres: without a session list and vote answer 401, not 501", async () => {
    const res = await probeProductionApp({
      list: { path: "/v1/governance/approvals" },
      vote: { method: "POST", path: "/v1/governance/approvals/appr-001/vote" },
    });
    for (const r of Object.values(res)) {
      expect(r.status).toBe(401);
      expect(JSON.parse(r.body).error).toBe("unauthenticated");
    }
  });

  test("rendicion status requires a session before the M36 completion gate (#543)", async () => {
    const res = await probeProductionApp({
      rendicion: { path: "/v1/governance/rendicion-status" },
    });
    expect(res.rendicion.status).toBe(401);
    expect(JSON.parse(res.rendicion.body).error).toBe("unauthenticated");
  });
});
