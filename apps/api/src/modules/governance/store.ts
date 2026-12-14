import { and, count, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { approval, approvalVote } from "../../db/schema.ts";
import { appendEvents, currentStreamVersion } from "../../events/event-store.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";
import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import { enterOwnerTenantScope, withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  assertApprovalFlowInput,
  assertApprovalRequestOwner,
  type ApprovalMode,
  type VoteChoice,
} from "../approvals-signature/domain.ts";

export type ApprovalQuorum = "double" | "triple" | "plenary";

export type ApprovalRecord = {
  id: string;
  copropertyId: string;
  title: string;
  amountMinor: number | null;
  quorum: ApprovalQuorum;
  votes_required: number;
  votes_cast: number;
  status: "pending" | "approved" | "rejected";
  module_ref: "M36" | "M32" | "M10";
  mode: ApprovalMode | null;
};

export class ApprovalAlreadyVotedError extends Error {}

export class ApprovalNotFoundError extends Error {}

export class ApprovalNotPendingError extends Error {}

export class ApprovalAlreadyConsumedError extends Error {}

type ApprovalRow = typeof approval.$inferSelect;

function toRecord(row: ApprovalRow, votesCast: number): ApprovalRecord {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    title: row.title,
    amountMinor: row.amountMinor,
    quorum: row.quorum as ApprovalQuorum,
    votes_required: row.votesRequired,
    votes_cast: votesCast,
    status: row.status as ApprovalRecord["status"],
    module_ref: row.moduleRef as ApprovalRecord["module_ref"],
    mode: null,
  };
}

async function appendGovernanceEvent(
  tx: DbTx,
  ctx: TenantContext,
  type: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const streamId = `governance:${ctx.copropertyId}`;
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
    streamId,
    expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
    events: [{ type, payload, actorUserId: ctx.userId }],
  });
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

/** Creates an approval and emits governance.approval.created.v1. Schema gap: `approval.mode` column missing. */
export async function createApproval(
  ctx: TenantContext,
  input: {
    id: string;
    title: string;
    amountMinor: number | null;
    quorum: ApprovalQuorum;
    votesRequired: number;
    moduleRef: "M36" | "M32" | "M10";
    mode: string;
    order: string;
  },
): Promise<ApprovalRecord> {
  assertApprovalFlowInput({ mode: input.mode, order: input.order });
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .insert(approval)
      .values({
        id: input.id,
        copropertyId: ctx.copropertyId,
        title: input.title,
        amountMinor: input.amountMinor,
        quorum: input.quorum,
        votesRequired: input.votesRequired,
        status: "pending",
        moduleRef: input.moduleRef,
      })
      .returning();
    if (!row) throw new Error("create_approval_insert_returned_no_row");
    await appendGovernanceEvent(tx, ctx, "governance.approval.created.v1", {
      approval_id: row.id,
      title: row.title,
      module_ref: row.moduleRef,
    });
    return toRecord(row, 0);
  });
}

/**
 * Records the caller's vote (approve/reject/abstain) and closes the approval when quorum is reached.
 * Schema gap: approval_vote has no `vote` column, so only `approve` rows enter the tally table;
 * reject/abstain are recorded in the approval.voted event payload (and audit) but never count
 * toward votesRequired. SELECT ... FOR UPDATE serializes concurrent voters.
 */
export async function castApprovalVote(
  ctx: TenantContext,
  approvalId: string,
  vote: VoteChoice = "approve",
): Promise<ApprovalRecord | null> {
  try {
    return await withTenantContext(ctx, async (tx) => {
      const [row] = await tx
        .select()
        .from(approval)
        .where(and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.id, approvalId)))
        .for("update");
      if (!row || row.status !== "pending") return null;

      // Only approve rows are tally rows; reject/abstain must not inflate votes_cast.
      if (vote === "approve") {
        await tx.insert(approvalVote).values({
          copropertyId: ctx.copropertyId,
          approvalId,
          voterUserId: ctx.userId,
        });
      }
      const [tally] = await tx
        .select({ n: count() })
        .from(approvalVote)
        .where(and(eq(approvalVote.copropertyId, ctx.copropertyId), eq(approvalVote.approvalId, approvalId)));
      const votesCast = tally?.n ?? 0;

      let newStatus: ApprovalRecord["status"] = row.status as ApprovalRecord["status"];
      if (vote === "approve" && votesCast >= row.votesRequired) {
        newStatus = "approved";
        await tx
          .update(approval)
          .set({ status: "approved" })
          .where(and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.id, approvalId)));
        await appendGovernanceEvent(tx, ctx, "governance.approval.completed.v1", {
          approval_id: approvalId,
          status: "approved",
          votes_cast: votesCast,
        });
      }

      await appendGovernanceEvent(tx, ctx, "approval.voted", {
        approval_id: approvalId,
        voter: ctx.userId,
        vote,
        new_status: newStatus,
      });

      return toRecord({ ...row, status: newStatus }, votesCast);
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ApprovalAlreadyVotedError();
    throw err;
  }
}

export function countPendingApprovals(ctx: TenantContext): Promise<number> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx.select({ n: count() }).from(approval).where(eq(approval.status, "pending"));
    return row?.n ?? 0;
  });
}

/** Creates an ApprovalRequest (separate entity). Requires owner + subject (422 owner_required / invalid_subject). */
export async function createApprovalRequest(
  ctx: TenantContext,
  input: {
    id: string;
    ownerPersonId: string;
    subjectType: string;
    subjectId: string;
    mode: string;
    order: string;
  },
): Promise<void> {
  assertApprovalRequestOwner({
    ownerPersonId: input.ownerPersonId,
    subjectType: input.subjectType,
    subjectId: input.subjectId,
  });
  assertApprovalFlowInput({ mode: input.mode, order: input.order });
  // Schema gap: no approval_request table exists; persistence is pending migration.
  await withTenantContext(ctx, async (tx) => {
    await appendGovernanceEvent(tx, ctx, "governance.approval_request.created.v1", {
      approval_request_id: input.id,
      owner_person_id: input.ownerPersonId,
      subject_type: input.subjectType,
      subject_id: input.subjectId,
      mode: input.mode,
      order: input.order,
    });
  });
}

/** Dev seed: the two fixture approvals with their prior votes cast by synthetic voters. Idempotent. */
export async function seedApprovalFixtures(tx: DbTx, copropertyId: string): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  await tx
    .insert(approval)
    .values([
      { id: "appr-001", copropertyId, title: "Pago vigilancia Noviembre 2025", amountMinor: 18_500_000, quorum: "double", votesRequired: 2, moduleRef: "M36" },
      { id: "appr-002", copropertyId, title: "Aprobación rendición Q3 2025", amountMinor: null, quorum: "plenary", votesRequired: 5, moduleRef: "M32" },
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
