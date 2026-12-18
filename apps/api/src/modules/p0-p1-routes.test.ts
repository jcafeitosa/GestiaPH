import { beforeEach, describe, expect, test } from "bun:test";
import { monthCloseSchema } from "@gestiaph/contracts/finance";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../tenant/dev-store.ts";
import { resetApprovalFixtures } from "./governance/fixture-store.ts";
import { resetOperationsFixtures } from "./operations/fixture-store.ts";

// Queries Postgres: runs only when TEST_DATABASE_URL is set (the tenant-rls CI job sets it).
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

beforeEach(async () => {
  resetDevTenantStore();
  await resetOperationsFixtures();
  await resetApprovalFixtures();
});

const headers = (userId: string) => ({
  "x-dev-user-id": userId,
  "x-coproperty-id": DEV_COPROPERTY_A,
});

describe.skipIf(!DB_TESTS)("P0/P1 domain routes (dev fixtures)", () => {
  test("council summary keeps the real M36 count and marks M32 widgets pending (null, no fixtures)", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/council/dashboard-summary", {
        headers: headers(DEV_USER_GAMMA),
      }),
    );
    const body = (await res.json()) as any;
    expect(body.widgets.pending_approvals_m36).toBe(2);
    expect(body.widgets.rendicion_period_open_m32).toBeNull();
    expect(body.widgets.portal_transparencia_nivel).toBeNull();
  });

  test("consejo can vote approval", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/governance/approvals/appr-001/vote", {
        method: "POST",
        headers: headers(DEV_USER_GAMMA),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.approval.votes_cast).toBe(2);
    expect(body.approval.status).toBe("approved");
  });

  test("porteria can list visitors", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/porteria/visitors", {
        headers: headers(DEV_USER_DELTA),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.items.length).toBeGreaterThan(0);
  });

  test("residente can create pqrs", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/pqrs", {
        method: "POST",
        headers: {
          ...headers(DEV_USER_ZETA),
          "content-type": "application/json",
        },
        body: JSON.stringify({ subject: "Filtración en garaje" }),
      }),
    );
    expect(res.status).toBe(201);
  });

  test("public vendor lookup with an unknown token answers 404 bid_not_found (no demo fixture)", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/public/vendor-bids/lookup", {
        headers: {
          "x-vendor-token": "demo-vendor-bid-token-a",
          "x-real-ip": "198.51.100.9",
        },
      }),
    );
    expect(res.status).toBe(404);
    const body = (await res.json()) as any;
    expect(body.error).toBe("bid_not_found");
  });

  test("admin_ph month close answers the real checklist (200), not the old 501 placeholder (#402)", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/finance/month-close?period=2025-11", {
        headers: headers(DEV_USER_ALPHA),
      }),
    );
    expect(res.status).toBe(200);
    expect(monthCloseSchema.parse(await res.json()).period).toBe("2025-11");
  });
});
