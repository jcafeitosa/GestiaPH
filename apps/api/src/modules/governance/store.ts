import { and, count, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { approval, approvalVote } from "../../db/schema.ts";
import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import { enterOwnerTenantScope, withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";

export type ApprovalQuorum = "double" | "triple" | "plenary";

export type ApprovalRecord = {
  id: string;
  copropertyId: string;
  title: string;
  amountCop: number | null;
  quorum: ApprovalQuorum;
  votes_required: number;
  votes_cast: number;
  status: "pending" | "approved" | "rejected";
  module_ref: "M36" | "M32" | "M10";
};

export class ApprovalAlreadyVotedError extends Error {}

type ApprovalRow = typeof approval.$inferSelect;

function toRecord(row: ApprovalRow, votesCast: number): ApprovalRecord {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    title: row.title,
    amountCop: row.amountCop,
    quorum: row.quorum as ApprovalQuorum,
    votes_required: row.votesRequired,
    votes_cast: votesCast,
    status: row.status as ApprovalRecord["status"],
    module_ref: row.moduleRef as ApprovalRecord["module_ref"],
  };
}

/** Approvals of the caller's coproperty. votes_cast is the count of approval_vote rows. */
export function listApprovals(ctx: TenantContext): Promise<ApprovalRecord[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select({ approval, votes: sql<number>`count(${approvalVote.id})::int` })
      .from(approval)
      .leftJoin(
        approvalVote,
        and(eq(approvalVote.copropertyId, approval.copropertyId), eq(approvalVote.approvalId, approval.id)),
      )
      .groupBy(approval.copropertyId, approval.id)
      .orderBy(approval.id);
    return rows.map((r) => toRecord(r.approval, r.votes));
  });
}

export function countPendingApprovals(ctx: TenantContext): Promise<number> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx.select({ n: count() }).from(approval).where(eq(approval.status, "pending"));
    return row?.n ?? 0;
  });
}

/**
 * Records the caller's single vote and closes the approval when votes_required is reached, in one
 * transaction. SELECT ... FOR UPDATE on the approval row serializes concurrent voters: the vote that
 * reaches the quorum closes it, and a later voter finds it closed. Returns null when the approval does
 * not exist in this coproperty or is no longer pending (no vote row is written). A second vote by the
 * same voter throws ApprovalAlreadyVotedError (unique key on coproperty, approval, voter).
 */
export async function castApprovalVote(
  ctx: TenantContext,
  approvalId: string,
): Promise<ApprovalRecord | null> {
  try {
    return await withTenantContext(ctx, async (tx) => {
      const [row] = await tx
        .select()
        .from(approval)
        .where(and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.id, approvalId)))
        .for("update");
      if (!row || row.status !== "pending") return null;

      await tx.insert(approvalVote).values({
        copropertyId: ctx.copropertyId,
        approvalId,
        voterUserId: ctx.userId,
      });
      const [tally] = await tx
        .select({ n: count() })
        .from(approvalVote)
        .where(and(eq(approvalVote.copropertyId, ctx.copropertyId), eq(approvalVote.approvalId, approvalId)));
      const votesCast = tally?.n ?? 0;

      if (votesCast >= row.votesRequired) {
        await tx
          .update(approval)
          .set({ status: "approved" })
          .where(and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.id, approvalId)));
        return toRecord({ ...row, status: "approved" }, votesCast);
      }
      return toRecord(row, votesCast);
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ApprovalAlreadyVotedError();
    throw err;
  }
}

/** Dev seed: the two fixture approvals with their prior votes cast by synthetic voters. Idempotent. */
export async function seedApprovalFixtures(tx: DbTx, copropertyId: string): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  await tx
    .insert(approval)
    .values([
      { id: "appr-001", copropertyId, title: "Pago vigilancia Noviembre 2025", amountCop: 18_500_000, quorum: "double", votesRequired: 2, moduleRef: "M36" },
      { id: "appr-002", copropertyId, title: "Aprobación rendición Q3 2025", amountCop: null, quorum: "plenary", votesRequired: 5, moduleRef: "M32" },
    ])
    .onConflictDoNothing();
  await tx
    .insert(approvalVote)
    .values([
      { copropertyId, approvalId: "appr-001", voterUserId: "seed-voter-1" },
      { copropertyId, approvalId: "appr-002", voterUserId: "seed-voter-1" },
      { copropertyId, approvalId: "appr-002", voterUserId: "seed-voter-2" },
      { copropertyId, approvalId: "appr-002", voterUserId: "seed-voter-3" },
    ])
    .onConflictDoNothing();
}

/** Dev and test only: runs on the owner connection (approval_vote has no DELETE grant for the app role). */
export async function resetApprovalFixtures(): Promise<void> {
  await db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    await tx.execute(sql`delete from approval_consumption where coproperty_id = ${DEV_COPROPERTY_A}::uuid`);
    await tx.delete(approvalVote).where(eq(approvalVote.copropertyId, DEV_COPROPERTY_A));
    await tx.delete(approval).where(eq(approval.copropertyId, DEV_COPROPERTY_A));
    await seedApprovalFixtures(tx, DEV_COPROPERTY_A);
  });
}
