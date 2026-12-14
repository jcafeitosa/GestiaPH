// M2 T-4: finance handler answers 403 forbidden_role to roles outside its allow-list.
// The gate runs before the 501 response, so no database is needed.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  monthCloseNotImplementedSchema,
  monthCloseResponseSchema,
  monthCloseSchema,
} from "@gestiaph/contracts/finance";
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

// #349 parity + #402 GA guard: an allowed role must still get the documented
// 501 not_implemented body — never a fabricated 200 close — and that body must
// parse with the union contract (and must not parse as the success shape).
describe("month-close parity (#349, GA guard #402)", () => {
  test("admin_ph gets 501 whose body matches the union contract, not the success schema", async () => {
    const res = await app.handle(req("GET", "/v1/finance/month-close?period=2026-11", DEV_USER_ALPHA));
    expect(res.status).toBe(501);
    const body: unknown = await res.json();
    expect(monthCloseNotImplementedSchema.safeParse(body).success).toBe(false);
    expect(monthCloseResponseSchema.safeParse(body).success).toBe(true);
    expect(monthCloseSchema.safeParse(body).success).toBe(false);
  });
});
