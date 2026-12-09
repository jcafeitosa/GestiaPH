// M2 T-4: finance handler answers 403 forbidden_role to roles outside its allow-list.
// The gate runs before the 501 response, so no database is needed.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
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

describe("M2 T-4: finance handlers answer 403 forbidden_role", () => {
  // Allowed: council shell, fiscal oversight, admin_ph, director, accountant.
  test("residente gets 403 forbidden_role on GET /v1/finance/month-close", async () => {
    const res = await app.handle(req("GET", "/v1/finance/month-close", DEV_USER_ZETA));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("porteria gets 403 forbidden_role on GET /v1/finance/month-close", async () => {
    const res = await app.handle(req("GET", "/v1/finance/month-close", DEV_USER_DELTA));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });
});
