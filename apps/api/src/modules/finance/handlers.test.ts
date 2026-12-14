// M2 T-4: finance handler answers 403 forbidden_role to roles outside its allow-list.
// The gate runs before any database access, so no database is needed.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { monthCloseInvalidPeriodSchema, monthCloseSchema } from "@gestiaph/contracts/finance";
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

// #402: the period is validated before the database, so these run without one.
// The old route answered 501 for every allowed role; it never does now.
describe("month-close period validation (#402)", () => {
  for (const path of ["/v1/finance/month-close", "/v1/finance/month-close?period=2026-13", "/v1/finance/month-close?period=nope"]) {
    test(`admin_ph gets 422 invalid_period on ${path}`, async () => {
      const res = await app.handle(req("GET", path, DEV_USER_ALPHA));
      expect(res.status).toBe(422);
      expect(monthCloseInvalidPeriodSchema.parse(await res.json()).error).toBe("invalid_period");
    });
  }

  test("the success contract is the checklist, not the old not_implemented body", () => {
    expect(
      monthCloseSchema.safeParse({ error: "not_implemented", message: "Cierre mensual aún no está disponible." }).success,
    ).toBe(false);
  });
});
