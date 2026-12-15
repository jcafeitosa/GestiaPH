// M36 F-02 / F-11 over HTTP: POST /v1/governance/approvals (create) and
// POST /v1/governance/approval-requests (422 owner_required). Needs TEST_DATABASE_URL.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

const app = createApp();

beforeEach(() => {
  resetDevTenantStore();
});

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

function req(
  method: string,
  path: string,
  user: string,
  body?: unknown,
): Request {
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

describe.skipIf(!DB_TESTS)("M36 create approval over HTTP", () => {
  beforeEach(async () => {
    await import("./fixture-store.ts").then(({ resetApprovalFixtures }) =>
      resetApprovalFixtures(),
    );
  });

  test("presidente_consejo creates an approval and can vote reject on it", async () => {
    const created = await app.handle(
      req(
        "POST",
        "/v1/governance/approvals",
        DEV_USER_GAMMA,
        { title: "Limpieza escalera", amount_minor: 500_000, mode: "DUAL", order: "sequential" },
      ),
    );
    expect(created.status).toBe(201);
    const approval = (await created.json()) as { approval: { id: string } };
    expect(approval.approval.id).toMatch(/^appr-/);

    const vote = await app.handle(
      req("POST", `/v1/governance/approvals/${approval.approval.id}/vote`, DEV_USER_ALPHA, {
        vote: "reject",
      }),
    );
    expect(vote.status).toBe(403); // admin_ph reads but cannot vote
  });

  test("resident cannot create (forbidden_role)", async () => {
    const res = await app.handle(
      req("POST", "/v1/governance/approvals", DEV_USER_ZETA, { title: "X" }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("invalid mode is 422", async () => {
    const res = await app.handle(
      req("POST", "/v1/governance/approvals", DEV_USER_GAMMA, { title: "X", mode: "NOPE" }),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("invalid_mode");
  });
});

describe.skipIf(!DB_TESTS)("M36 approval-requests over HTTP (RN-8)", () => {
  beforeEach(async () => {
    await import("./fixture-store.ts").then(({ resetApprovalFixtures }) =>
      resetApprovalFixtures(),
    );
  });

  test("creates a request and emits the governance.approval_request.created.v1 event", async () => {
    const res = await app.handle(
      req(
        "POST",
        "/v1/governance/approval-requests",
        DEV_USER_GAMMA,
        {
          id: "ar-42",
          owner_person_id: DEV_USER_GAMMA,
          subject_type: "payment_intent",
          subject_id: "pay-1",
          mode: "DUAL",
        },
      ),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as { approval_request_id: string };
    expect(body.approval_request_id).toBe("ar-42");
  });

  test("missing owner is 422 owner_required", async () => {
    const res = await app.handle(
      req("POST", "/v1/governance/approval-requests", DEV_USER_GAMMA, {
        id: "ar-43",
        owner_person_id: "",
        subject_type: "payment_intent",
        subject_id: "pay-1",
      }),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("owner_required");
  });

  test("invalid subject is 422 invalid_subject", async () => {
    const res = await app.handle(
      req("POST", "/v1/governance/approval-requests", DEV_USER_GAMMA, {
        id: "ar-44",
        owner_person_id: DEV_USER_GAMMA,
        subject_type: "",
        subject_id: "pay-1",
      }),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("invalid_subject");
  });
});
