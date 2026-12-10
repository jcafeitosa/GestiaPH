// M2 T-4: governance handlers answer 403 forbidden_role to roles outside their allow-list.
// The gate runs before any dev fixture is read, so no database is needed.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { probeProductionApp } from "../../../test/prod-child.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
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

describe("M2 T-4: governance handlers answer 403 forbidden_role", () => {
  // Allowed: council shell, admin_ph, revisor_fiscal.
  test("residente gets 403 forbidden_role on GET /v1/governance/approvals", async () => {
    const res = await app.handle(req("GET", "/v1/governance/approvals", DEV_USER_ZETA));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("residente gets 403 forbidden_role on GET /v1/governance/rendicion-status", async () => {
    const res = await app.handle(req("GET", "/v1/governance/rendicion-status", DEV_USER_ZETA));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  // Allowed: council shell only. admin_ph reads approvals but cannot vote.
  test("admin_ph gets 403 forbidden_role on POST /v1/governance/approvals/:id/vote", async () => {
    const res = await app.handle(req("POST", "/v1/governance/approvals/ap-1/vote", DEV_USER_ALPHA));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("porteria gets 403 forbidden_role on POST /v1/governance/approvals/:id/vote", async () => {
    const res = await app.handle(req("POST", "/v1/governance/approvals/ap-1/vote", DEV_USER_DELTA));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });
});

describe("approval state outside development", () => {
  test("list, vote and rendicion status answer 501 not_implemented_persistence", async () => {
    const res = await probeProductionApp({
      list: { path: "/v1/governance/approvals" },
      vote: { method: "POST", path: "/v1/governance/approvals/appr-001/vote" },
      rendicion: { path: "/v1/governance/rendicion-status" },
    });
    for (const r of Object.values(res)) {
      expect(r.status).toBe(501);
      expect(JSON.parse(r.body).error).toBe("not_implemented_persistence");
    }
  });
});
