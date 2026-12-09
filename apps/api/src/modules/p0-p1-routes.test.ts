import { beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createApp } from "../app.ts";
import { db } from "../db/client.ts";
import { approvalVote } from "../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_GAMMA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../tenant/dev-store.ts";
import { resetDomainFixtures } from "./domain/dev-fixtures.ts";
import { resetOperationsFixtures } from "./operations/store.ts";

// Queries Postgres: runs only when TEST_DATABASE_URL is set (the tenant-rls CI job sets it).
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

beforeEach(async () => {
  resetDevTenantStore();
  resetDomainFixtures();
  await resetOperationsFixtures();
  await db.delete(approvalVote).where(eq(approvalVote.copropertyId, DEV_COPROPERTY_A));
});

const headers = (userId: string) => ({
  "x-dev-user-id": userId,
  "x-coproperty-id": DEV_COPROPERTY_A,
});

describe.skipIf(!DB_TESTS)("P0/P1 domain routes (dev fixtures)", () => {
  test("council summary reflects pending approvals", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/council/dashboard-summary", {
        headers: headers(DEV_USER_GAMMA),
      }),
    );
    const body = (await res.json()) as any;
    expect(body.widgets.pending_approvals_m36).toBe(2);
    expect(body.widgets.rendicion_period_open_m32).toBe("2025-Q3");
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

  test("public vendor bid whose closes_at is past answers 410 bid_closed", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request(
        "http://localhost/v1/public/vendor-bids/demo-vendor-bid-token-a",
      ),
    );
    expect(res.status).toBe(410);
    const body = (await res.json()) as any;
    expect(body.error).toBe("bid_closed");
  });

  test("admin_ph month close answers 501 until persisted", async () => {
    const app = createApp();
    const res = await app.handle(
      new Request("http://localhost/v1/finance/month-close?period=2025-11", {
        headers: headers(DEV_USER_ALPHA),
      }),
    );
    expect(res.status).toBe(501);
    const body = (await res.json()) as any;
    expect(body.error).toBe("not_implemented");
  });
});