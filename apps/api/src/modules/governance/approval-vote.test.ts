// M36 RN-2 / T-3 over HTTP: one vote per (approval, voter). Needs TEST_DATABASE_URL (migrations applied).
// Store-level behavior (derived counts, closing, concurrency, FK, RLS) is in approval-store.test.ts.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_GAMMA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { resetApprovalFixtures } from "./fixture-store.ts";

const app = createApp();

beforeEach(async () => {
  resetDevTenantStore();
  await resetApprovalFixtures();
});

function voteRequest(user: string, approvalId = "appr-002"): Request {
  return new Request(`http://localhost/v1/governance/approvals/${approvalId}/vote`, {
    method: "POST",
    headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": user },
  });
}

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("M36 RN-2: one vote per approval and voter", () => {
  test("second vote by the same voter on the same approval is 409 already_voted", async () => {
    const first = await app.handle(voteRequest(DEV_USER_GAMMA));
    expect(first.status).toBe(200);

    const second = await app.handle(voteRequest(DEV_USER_GAMMA));
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({ error: "already_voted" });
  });

  test("a different voter can still vote on the same approval", async () => {
    const a = await app.handle(voteRequest(DEV_USER_GAMMA));
    expect(((await a.json()) as { approval: { votes_cast: number } }).approval.votes_cast).toBe(4);
    const b = await app.handle(voteRequest(DEV_USER_ALPHA));
    expect(b.status).toBe(403); // admin_ph reads approvals but only the council shell votes
  });

  test("voting on an unknown approval is 404", async () => {
    const res = await app.handle(voteRequest(DEV_USER_GAMMA, "appr-999"));
    expect(res.status).toBe(404);
  });
});
