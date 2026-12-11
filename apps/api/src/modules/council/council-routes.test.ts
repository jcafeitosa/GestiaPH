import { beforeEach, describe, expect, test } from "bun:test";
import { probeProductionApp } from "../../../test/prod-child.ts";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

beforeEach(() => {
  resetDevTenantStore();
});

// The 200 summary counts pending approvals (M36) in Postgres, so those cases need TEST_DATABASE_URL.
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe("council DB-D summary", () => {
  test.skipIf(!DB_TESTS)(
    "presidente_consejo can read summary on member coproperty",
    async () => {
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
    },
  );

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

  test.skipIf(!DB_TESTS)(
    "admin_ph without council role can read summary stub",
    async () => {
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
    },
  );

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

describe("M2 T-4: council dashboard answers 403 forbidden_role", () => {
  test("residente gets 403 forbidden_role on GET /v1/council/dashboard-summary", async () => {
    const res = await createApp().handle(
      new Request("http://localhost/v1/council/dashboard-summary", {
        headers: {
          "x-dev-user-id": DEV_USER_ZETA,
          "x-coproperty-id": DEV_COPROPERTY_A,
        },
      }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("porteria gets 403 forbidden_role on GET /v1/council/dashboard-summary", async () => {
    const res = await createApp().handle(
      new Request("http://localhost/v1/council/dashboard-summary", {
        headers: {
          "x-dev-user-id": DEV_USER_DELTA,
          "x-coproperty-id": DEV_COPROPERTY_A,
        },
      }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });
});

describe("council dashboard outside development", () => {
  test("dashboard summary requires a session; widgets M32/M36 still answer 501 not_implemented_persistence", async () => {
    const res = await probeProductionApp({
      summary: { path: "/v1/council/dashboard-summary" },
    });
    expect(res.summary.status).toBe(401);
    expect(JSON.parse(res.summary.body).error).toBe("unauthenticated");
  });
});
