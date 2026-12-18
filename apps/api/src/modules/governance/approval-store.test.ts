// M36 approvals persisted in Postgres: derived vote counts, one vote per voter, serialized closing, tenant
// isolation and the composite FK from approval_vote. Needs TEST_DATABASE_URL (migrations applied).
import { ownerTx } from "../../tenant/owner-write.ts";
import { beforeEach, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { approvalVote } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_GAMMA,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  ApprovalAlreadyVotedError,
  castApprovalVote,
  countPendingApprovals,
  listApprovals,
} from "./store.ts";
import { resetApprovalFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const ctx = (userId: string, copropertyId = DEV_COPROPERTY_A): TenantContext => ({
  userId,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: ["presidente_consejo", "consejero"],
});

describe.skipIf(!DB_TESTS)("M36 approvals in Postgres", () => {
  beforeEach(async () => {
    await resetApprovalFixtures();
  });

  test("list derives votes_cast from approval_vote rows", async () => {
    const items = (await listApprovals(ctx(DEV_USER_GAMMA))).items;
    const byId = Object.fromEntries(items.map((a) => [a.id, a]));
    // COP 18,500,000 in minor units (x100, #297): amount_minor stores centavos, never whole pesos.
    expect(byId["appr-001"]).toMatchObject({ votes_required: 2, votes_cast: 1, status: "pending", amountMinor: 1_850_000_000 });
    expect(byId["appr-002"]).toMatchObject({ votes_required: 5, votes_cast: 3, status: "pending", amountMinor: null });
    expect(await countPendingApprovals(ctx(DEV_USER_GAMMA))).toBe(2);
  });

  test("the vote that reaches votes_required closes the approval as approved", async () => {
    const closed = await castApprovalVote(ctx(DEV_USER_GAMMA), "appr-001");
    expect(closed).toMatchObject({ votes_cast: 2, status: "approved" });
    expect(await countPendingApprovals(ctx(DEV_USER_GAMMA))).toBe(1);
  });

  test("a vote below the quorum counts and leaves the approval pending", async () => {
    const open = await castApprovalVote(ctx(DEV_USER_GAMMA), "appr-002");
    expect(open).toMatchObject({ votes_cast: 4, status: "pending" });
  });

  test("the same voter twice on the same approval throws ApprovalAlreadyVotedError and counts once", async () => {
    await castApprovalVote(ctx(DEV_USER_GAMMA), "appr-002");
    await expect(castApprovalVote(ctx(DEV_USER_GAMMA), "appr-002")).rejects.toBeInstanceOf(ApprovalAlreadyVotedError);
    const [after] = (await listApprovals(ctx(DEV_USER_GAMMA))).items.filter((a) => a.id === "appr-002");
    expect(after?.votes_cast).toBe(4);
  });

  test("voting on a closed or unknown approval returns null and writes no vote row", async () => {
    await castApprovalVote(ctx(DEV_USER_GAMMA), "appr-001");
    expect(await castApprovalVote(ctx(DEV_USER_ALPHA), "appr-001")).toBeNull();
    expect(await castApprovalVote(ctx(DEV_USER_ALPHA), "appr-999")).toBeNull();
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) => tx
      .select({ id: approvalVote.id })
      .from(approvalVote)
      .where(and(eq(approvalVote.copropertyId, DEV_COPROPERTY_A), eq(approvalVote.voterUserId, DEV_USER_ALPHA))));
    expect(rows).toHaveLength(0);
  });

  test("concurrent voters never push votes past votes_required: exactly one closes, the rest see it closed", async () => {
    const voters = ["v-1", "v-2", "v-3", "v-4", "v-5"];
    const results = await Promise.all(voters.map((v) => castApprovalVote(ctx(v), "appr-001")));
    expect(results.filter((r) => r !== null)).toHaveLength(1);
    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) => tx
      .select({ id: approvalVote.id })
      .from(approvalVote)
      .where(and(eq(approvalVote.copropertyId, DEV_COPROPERTY_A), eq(approvalVote.approvalId, "appr-001"))));
    expect(rows).toHaveLength(2);
    const [after] = (await listApprovals(ctx(DEV_USER_GAMMA))).items.filter((a) => a.id === "appr-001");
    expect(after).toMatchObject({ votes_cast: 2, status: "approved" });
  });

  test("another coproperty neither lists nor votes on the approval (RLS)", async () => {
    expect((await listApprovals(ctx(DEV_USER_GAMMA, DEV_COPROPERTY_B))).items).toEqual([]);
    expect(await castApprovalVote(ctx(DEV_USER_GAMMA, DEV_COPROPERTY_B), "appr-001")).toBeNull();
  });

  test("approval_vote cannot reference an approval that does not exist (composite FK)", async () => {
    await expect(
      withTenantContext(ctx(DEV_USER_GAMMA), (tx) =>
        tx.insert(approvalVote).values({ copropertyId: DEV_COPROPERTY_A, approvalId: "ghost", voterUserId: DEV_USER_GAMMA }),
      ),
    ).rejects.toThrow();
  });
});
