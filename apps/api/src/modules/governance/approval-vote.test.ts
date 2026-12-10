// M36 RN-2 / T-3: one vote per (approval, voter), enforced by approval_vote's unique key. Needs TEST_DATABASE_URL.
import { beforeEach, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { approvalVote } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_GAMMA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { castApprovalVote, listApprovals, resetDomainFixtures } from "../domain/dev-fixtures.ts";

const app = createApp();

beforeEach(async () => {
  resetDevTenantStore();
  resetDomainFixtures();
  await db.delete(approvalVote).where(eq(approvalVote.copropertyId, DEV_COPROPERTY_A));
});

function voteRequest(user: string, approvalId = "appr-002"): Request {
  return new Request(`http://localhost/v1/governance/approvals/${approvalId}/vote`, {
    method: "POST",
    headers: { "x-coproperty-id": DEV_COPROPERTY_A, "x-dev-user-id": user },
  });
}

function ctxFor(userId: string): TenantContext {
  return {
    userId,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId: DEV_COPROPERTY_A,
    roles: ["presidente_consejo", "consejero"],
  };
}

// Queries Postgres: runs only when TEST_DATABASE_URL is set (the tenant-rls CI job sets it).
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
    const counted = await castApprovalVote(ctxFor(DEV_USER_GAMMA), "appr-002");
    expect(counted?.votes_cast).toBe(4);

    const other = await castApprovalVote(ctxFor(DEV_USER_ALPHA), "appr-002");
    expect(other?.votes_cast).toBe(5);
  });

  test.each(["approved", "rejected"] as const)(
    "approval closed to %s during the vote insert: the vote row is deleted and not counted",
    async (closedAs) => {
      const approval = listApprovals(DEV_COPROPERTY_A).find((a) => a.id === "appr-001");
      if (!approval) throw new Error("fixture appr-001 missing");

      const result = await castApprovalVote(ctxFor(DEV_USER_GAMMA), "appr-001", {
        afterVoteInsert: () => {
          approval.status = closedAs;
        },
      });

      expect(result).toBeNull();
      expect(approval.votes_cast).toBe(1);
      const rows = await db
        .select({ id: approvalVote.id })
        .from(approvalVote)
        .where(
          and(
            eq(approvalVote.copropertyId, DEV_COPROPERTY_A),
            eq(approvalVote.approvalId, "appr-001"),
            eq(approvalVote.voterUserId, DEV_USER_GAMMA),
          ),
        );
      expect(rows).toHaveLength(0);
    },
  );
});

describe.skipIf(!DB_TESTS)("approval_vote_discard: the compensating discard only removes the caller's own vote in its coproperty", () => {
  async function ownVoteId(): Promise<string> {
    await castApprovalVote(ctxFor(DEV_USER_GAMMA), "appr-002");
    const [row] = await db
      .select({ id: approvalVote.id })
      .from(approvalVote)
      .where(
        and(
          eq(approvalVote.copropertyId, DEV_COPROPERTY_A),
          eq(approvalVote.approvalId, "appr-002"),
          eq(approvalVote.voterUserId, DEV_USER_GAMMA),
        ),
      );
    if (!row) throw new Error("fixture vote missing");
    return row.id;
  }

  async function discard(ctx: TenantContext, voteId: string): Promise<void> {
    await withTenantContext(ctx, (tx) =>
      tx.execute(sql`select approval_vote_discard(${voteId}::uuid)`),
    );
  }

  async function voteExists(voteId: string): Promise<boolean> {
    const rows = await db
      .select({ id: approvalVote.id })
      .from(approvalVote)
      .where(eq(approvalVote.id, voteId));
    return rows.length === 1;
  }

  test("another voter in the same coproperty cannot discard the vote", async () => {
    const voteId = await ownVoteId();
    await discard(ctxFor(DEV_USER_ALPHA), voteId);
    expect(await voteExists(voteId)).toBe(true);
  });

  test("the same voter in another coproperty cannot discard the vote", async () => {
    const voteId = await ownVoteId();
    await discard({ ...ctxFor(DEV_USER_GAMMA), copropertyId: DEV_COPROPERTY_B }, voteId);
    expect(await voteExists(voteId)).toBe(true);
  });

  test("the voter in its own coproperty discards the vote", async () => {
    const voteId = await ownVoteId();
    await discard(ctxFor(DEV_USER_GAMMA), voteId);
    expect(await voteExists(voteId)).toBe(false);
  });
});
