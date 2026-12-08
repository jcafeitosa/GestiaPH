import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_GAMMA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

const prevDevAuth = process.env.GESTIAPH_E0_DEV_AUTH;

beforeEach(() => {
  process.env.GESTIAPH_E0_DEV_AUTH = "1";
  resetDevTenantStore();
});

afterEach(() => {
  if (prevDevAuth === undefined) delete process.env.GESTIAPH_E0_DEV_AUTH;
  else process.env.GESTIAPH_E0_DEV_AUTH = prevDevAuth;
});

describe("council DB-D summary", () => {
  test("presidente_consejo can read summary on member coproperty", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/council/dashboard-summary", {
        headers: {
          "x-dev-user-id": DEV_USER_GAMMA,
          "x-coproperty-id": DEV_COPROPERTY_A,
        },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.shell).toBe("DB-D");
    expect(body.coproperty_id).toBe(DEV_COPROPERTY_A);
  });

  test("rejects cross-tenant", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/council/dashboard-summary", {
        headers: {
          "x-dev-user-id": DEV_USER_GAMMA,
          "x-coproperty-id": DEV_COPROPERTY_B,
        },
      }),
    );
    expect(res.status).toBe(403);
  });

  test("admin_ph without council role can read summary stub", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/council/dashboard-summary", {
        headers: {
          "x-dev-user-id": DEV_USER_ALPHA,
          "x-coproperty-id": DEV_COPROPERTY_A,
        },
      }),
    );
    expect(res.status).toBe(200);
  });

  test("user without roles on coproperty forbidden", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/council/dashboard-summary", {
        headers: {
          "x-dev-user-id": DEV_USER_BETA,
          "x-coproperty-id": DEV_COPROPERTY_A,
        },
      }),
    );
    expect(res.status).toBe(403);
  });
});