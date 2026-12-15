import { and, count, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { approval, approvalRecord, approvalRequest, approvalVote } from "../../db/schema.ts";
import { appendAuditEntry, loadAuditChainKey } from "../compliance/audit-log.ts";
import { appendEvents, currentStreamVersion } from "../../events/event-store.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID } from "../../tenant/dev-store.ts";
import { enterOwnerTenantScope, withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { assertSubjectRef } from "../approvals-signature/consumption.ts";
import {
  assertApprovalFlowInput,
  assertApprovalRequestOwner,
  DomainError,
  type ApprovalMode,
  type SignatureOrder,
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
  module_ref: "M36" | "M32" | "M10" | "M53";
  mode: ApprovalMode;
  order: SignatureOrder;
  subject_type: string | null;
  subject_id: string | null;
};

export class ApprovalAlreadyVotedError extends Error {}

export class ApprovalAlreadyExistsError extends Error {}

export class ApprovalNotFoundError extends Error {}

export class ApprovalNotPendingError extends Error {}

export class ApprovalAlreadyConsumedError extends Error {}

type ApprovalRow = typeof approval.$inferSelect;

/** Session ids are text; `person_id` is the spec's uuid identity and stays null when the id is not a uuid. */
function uuidOrNull(value: string): string | null {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : null;
}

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
    mode: row.mode as ApprovalMode,
    order: row.signatureOrder as SignatureOrder,
    subject_type: row.subjectType,
    subject_id: row.subjectId,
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

/** M34 RN-5: every creation, vote and conclusion of an approval leaves one audit entry in the same transaction. */
async function appendGovernanceAudit(
  tx: DbTx,
  ctx: TenantContext,
  action: string,
  entityRef: string,
): Promise<void> {
  await appendAuditEntry(
    tx,
    ctx.copropertyId,
    {
      actorType: ctx.principalKind === "agent" ? "agent" : "user",
      actorId: ctx.userId,
      action,
      entityRef,
    },
    loadAuditChainKey(),
  );
}

export type ListApprovalsFilter = {
  subjectType?: string;
  subjectId?: string;
};

/**
 * Approvals of the caller's coproperty. votes_cast is the count of approval_vote rows.
 * RF-174 (#446): `filter.subjectType`/`subjectId` anchor the read to one approved object — both
 * or neither (a half filter is `invalid_subject`, never a silent unfiltered list), so consumers
 * (M35, M45, M51, M53) fetch exactly the approvals bound to their act's subject.
 */
export async function listApprovals(ctx: TenantContext, filter: ListApprovalsFilter = {}): Promise<ApprovalRecord[]> {
  if ((filter.subjectType === undefined) !== (filter.subjectId === undefined)) {
    throw new DomainError("invalid_subject", "subject_type and subject_id are set together");
  }
  if (filter.subjectType !== undefined && filter.subjectId !== undefined) {
    assertSubjectRef({ subjectType: filter.subjectType, subjectId: filter.subjectId });
  }
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select({ approval, votes: sql<number>`count(${approvalVote.id})::int` })
      .from(approval)
      .leftJoin(
        approvalVote,
        and(eq(approvalVote.copropertyId, approval.copropertyId), eq(approvalVote.approvalId, approval.id)),
      )
      // Explicit tenant predicate (like getVerifiedApprovalRecord): the subject filter must never
      // surface another coproperty's approval even under a broader role than gestiaph_app.
      .where(
        filter.subjectType !== undefined && filter.subjectId !== undefined
          ? and(
              eq(approval.copropertyId, ctx.copropertyId),
              eq(approval.subjectType, filter.subjectType),
              eq(approval.subjectId, filter.subjectId),
            )
          : eq(approval.copropertyId, ctx.copropertyId),
      )
      .groupBy(approval.copropertyId, approval.id)
      .orderBy(approval.id);
    return rows.map((r) => toRecord(r.approval, r.votes));
  });
}

export type CreateApprovalFlowInput = {
  id: string;
  title: string;
  amountMinor: number | null;
  quorum: ApprovalQuorum;
  votesRequired: number;
  moduleRef: "M36" | "M32" | "M10" | "M53";
  mode: string;
  order: string;
  subjectType?: string | null;
  subjectId?: string | null;
  quorumRule?: Record<string, unknown> | null;
};

/**
 * Inserts one approval flow (with its pending record, created event and audit entry) inside the caller's
 * transaction. Cross-module consumers that must open a vote as part of their own act (M53 fraud holds, RN-12)
 * reuse this so the flow, the audit entry and the event commit or roll back together with the act.
 */
export async function insertApprovalFlow(
  tx: DbTx,
  ctx: TenantContext,
  input: CreateApprovalFlowInput,
): Promise<ApprovalRecord> {
  assertApprovalFlowInput({ mode: input.mode, order: input.order });
  const subjectType = input.subjectType ?? null;
  const subjectId = input.subjectId ?? null;
  if ((subjectType === null) !== (subjectId === null)) {
    throw new DomainError("invalid_subject", "subject_type and subject_id are set together");
  }
  if (subjectType !== null && subjectId !== null) assertSubjectRef({ subjectType, subjectId });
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
      mode: input.mode,
      signatureOrder: input.order,
      quorumRule: input.quorumRule ?? null,
      subjectType,
      subjectId,
      createdBy: ctx.userId,
    })
    .returning();
  if (!row) throw new Error("create_approval_insert_returned_no_row");
  await tx
    .insert(approvalRecord)
    .values({ copropertyId: ctx.copropertyId, approvalId: row.id, status: "pending" })
    .onConflictDoNothing();
  await appendGovernanceEvent(tx, ctx, "governance.approval.created.v1", {
    approval_id: row.id,
    title: row.title,
    module_ref: row.moduleRef,
    mode: row.mode,
    order: row.signatureOrder,
    subject_type: row.subjectType,
    subject_id: row.subjectId,
  });
  await appendGovernanceAudit(tx, ctx, "approval.created", `approval:${row.id}`);
  return toRecord(row, 0);
}

/** Creates an approval flow and emits governance.approval.created.v1. */
export async function createApproval(
  ctx: TenantContext,
  input: CreateApprovalFlowInput,
): Promise<ApprovalRecord> {
  try {
    return await withTenantContext(ctx, (tx) => insertApprovalFlow(tx, ctx, input));
  } catch (err) {
    if (isUniqueViolation(err)) throw new ApprovalAlreadyExistsError();
    throw err;
  }
}

/** One approval flow by id inside one coproperty, read in the caller's transaction (RLS scopes the tenant). */
export async function findApprovalInTx(
  tx: DbTx,
  copropertyId: string,
  approvalId: string,
): Promise<ApprovalRecord | null> {
  const [row] = await tx
    .select()
    .from(approval)
    .where(and(eq(approval.copropertyId, copropertyId), eq(approval.id, approvalId)))
    .limit(1);
  return row ? toRecord(row, 0) : null;
}

/**
 * The approval record a spending act must present (M45 RN-9, #544): the flow row of this coproperty,
 * tenant-scoped by RLS, or null when it does not exist here. The treasury domain decides from it
 * (existence, approved status, subject match); this read never leaks another coproperty's flow.
 */
export type VerifiedApprovalLookup = {
  id: string;
  status: string;
  moduleRef: string;
  subjectType: string | null;
  subjectId: string | null;
};

export function getVerifiedApprovalRecord(
  ctx: TenantContext,
  approvalId: string,
): Promise<VerifiedApprovalLookup | null> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select({
        id: approval.id,
        status: approval.status,
        moduleRef: approval.moduleRef,
        subjectType: approval.subjectType,
        subjectId: approval.subjectId,
      })
      .from(approval)
      // RLS scopes the tenant; the explicit coproperty predicate keeps the lookup tenant-scoped
      // even if a future caller runs it under a broader role.
      .where(and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.id, approvalId)))
      .limit(1);
    return row ?? null;
  });
}

/**
 * M32 completion gate (#543, M36 RN-9/T-8): the rendición counts as completed only when this coproperty
 * has an approved M32 approval flow. Any other state (absent, pending or rejected) keeps it incomplete.
 */
export function hasApprovedRendicionApproval(ctx: TenantContext): Promise<boolean> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select({ n: count() })
      .from(approval)
      .where(
        and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.moduleRef, "M32"), eq(approval.status, "approved")),
      );
    return (row?.n ?? 0) > 0;
  });
}

/**
 * Records the caller's vote (approve/reject/abstain) and closes the flow when the mode's rule is met.
 * The vote row keeps the choice, so the count and the decision come from the same rows. RN-4: a rejection
 * closes BOARD_ALL; in the other modes a partial rejection does not end the flow. SELECT ... FOR UPDATE
 * serializes concurrent voters.
 */
export async function castApprovalVote(
  ctx: TenantContext,
  approvalId: string,
  vote: VoteChoice = "approve",
  options: { ipHash?: string | null } = {},
): Promise<ApprovalRecord | null> {
  try {
    return await withTenantContext(ctx, async (tx) => {
      const [row] = await tx
        .select()
        .from(approval)
        .where(and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.id, approvalId)))
        .for("update");
      if (!row || row.status !== "pending") return null;
      // RN-12 (#545): the member linked to a fraud hold (the act's proposer, recorded as the flow creator)
      // is excluded from its vote. Null answers like a closed flow, without leaking the flow state.
      if (row.moduleRef === "M53" && row.createdBy !== null && row.createdBy === ctx.userId) return null;

      await tx.insert(approvalVote).values({
        copropertyId: ctx.copropertyId,
        approvalId,
        voterUserId: ctx.userId,
        vote,
        personId: uuidOrNull(ctx.userId),
        ipHash: options.ipHash ?? null,
      });
      const tally = await tx
        .select({ vote: approvalVote.vote, n: count() })
        .from(approvalVote)
        .where(and(eq(approvalVote.copropertyId, ctx.copropertyId), eq(approvalVote.approvalId, approvalId)))
        .groupBy(approvalVote.vote);
      const byVote = new Map(tally.map((t) => [t.vote, Number(t.n)]));
      const approves = byVote.get("approve") ?? 0;
      const votesCast = [...byVote.values()].reduce((sum, n) => sum + n, 0);

      let newStatus: ApprovalRecord["status"] = row.status as ApprovalRecord["status"];
      if (vote === "approve" && approves >= row.votesRequired) newStatus = "approved";
      else if (vote === "reject" && row.mode === "BOARD_ALL") newStatus = "rejected";

      if (newStatus !== "pending") {
        const decidedAt = new Date();
        await tx
          .update(approval)
          .set({ status: newStatus, decidedAt })
          .where(and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.id, approvalId)));
        await tx
          .insert(approvalRecord)
          .values({ copropertyId: ctx.copropertyId, approvalId, status: newStatus, decidedAt })
          .onConflictDoUpdate({
            target: [approvalRecord.copropertyId, approvalRecord.approvalId],
            set: { status: newStatus, decidedAt },
          });
        await appendGovernanceEvent(tx, ctx, "governance.approval.completed.v1", {
          approval_id: approvalId,
          status: newStatus,
          module_ref: row.moduleRef,
          decision: newStatus,
          subject_type: row.subjectType,
          subject_id: row.subjectId,
          votes_cast: votesCast,
        });
        // RF-174 (#446): the decision event consumers await, anchored to the approved object.
        await appendGovernanceEvent(tx, ctx, "governance.approval.decided.v1", {
          approval_id: approvalId,
          status: newStatus,
          module_ref: row.moduleRef,
          decision: newStatus,
          subject_type: row.subjectType,
          subject_id: row.subjectId,
          votes_cast: votesCast,
        });
        await appendGovernanceAudit(tx, ctx, "approval.completed", `approval:${approvalId}`);
      }

      await appendGovernanceEvent(tx, ctx, "governance.approval.voted.v1", {
        approval_id: approvalId,
        voter: ctx.userId,
        vote,
        new_status: newStatus,
        module_ref: row.moduleRef,
        subject_type: row.subjectType,
        subject_id: row.subjectId,
      });
      await appendGovernanceAudit(tx, ctx, "approval.voted", `approval:${approvalId}`);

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
    reason?: string | null;
    dueAt?: Date | null;
  },
): Promise<void> {
  assertApprovalRequestOwner({
    ownerPersonId: input.ownerPersonId,
    subjectType: input.subjectType,
    subjectId: input.subjectId,
  });
  assertApprovalFlowInput({ mode: input.mode, order: input.order });
  await withTenantContext(ctx, async (tx) => {
    await tx.insert(approvalRequest).values({
      id: input.id,
      copropertyId: ctx.copropertyId,
      requestedByAgentId: ctx.principalKind === "agent" ? ctx.userId : null,
      ownerPersonId: input.ownerPersonId,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      mode: input.mode,
      signatureOrder: input.order,
      reason: input.reason ?? null,
      dueAt: input.dueAt ?? null,
      status: "pending",
    });
    await appendGovernanceEvent(tx, ctx, "governance.approval_request.created.v1", {
      approval_request_id: input.id,
      owner_person_id: input.ownerPersonId,
      subject_type: input.subjectType,
      subject_id: input.subjectId,
      mode: input.mode,
      order: input.order,
    });
    await appendGovernanceAudit(tx, ctx, "approval_request.created", `approval_request:${input.id}`);
  });
}

/** Dev seed: the two fixture approvals with their prior votes cast by synthetic voters. Idempotent. */
export async function seedApprovalFixtures(tx: DbTx, copropertyId: string): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  await tx
    .insert(approval)
    .values([
      // COP 18,500,000 in minor units (x100): amount_minor stores centavos since #294 (#297).
      // RF-174 (#446): the seeded payment approval is anchored to its payment object, like the seed approval_request below.
      { id: "appr-001", copropertyId, title: "Pago vigilancia Noviembre 2025", amountMinor: 1_850_000_000, quorum: "double", votesRequired: 2, moduleRef: "M36", mode: "DUAL", signatureOrder: "sequential", subjectType: "payment_intent", subjectId: "pay-seed-1" },
      { id: "appr-002", copropertyId, title: "Aprobación rendición Q3 2025", amountMinor: null, quorum: "plenary", votesRequired: 5, moduleRef: "M32", mode: "BOARD_ALL", signatureOrder: "parallel" },
    ])
    .onConflictDoNothing();
  await tx
    .insert(approvalVote)
    .values([
      { copropertyId, approvalId: "appr-001", voterUserId: "seed-voter-1", vote: "approve" },
      { copropertyId, approvalId: "appr-002", voterUserId: "seed-voter-1", vote: "approve" },
      { copropertyId, approvalId: "appr-002", voterUserId: "seed-voter-2", vote: "approve" },
      { copropertyId, approvalId: "appr-002", voterUserId: "seed-voter-3", vote: "approve" },
    ])
    .onConflictDoNothing();
  await tx
    .insert(approvalRequest)
    .values({
      id: "ar-seed-001",
      copropertyId,
      ownerPersonId: "seed-owner-1",
      subjectType: "payment_intent",
      subjectId: "pay-seed-1",
      mode: "DUAL",
      signatureOrder: "sequential",
      reason: "Excepción de agente para pago recurrente",
      status: "pending",
    })
    .onConflictDoNothing();
}

/** Dev and test only: runs on the owner connection (approval_vote has no DELETE grant for the app role). */
export async function resetApprovalFixtures(): Promise<void> {
  // The dev tenant store is in memory, but the governance events read the coproperty country from Postgres, so the
  // DB suites need the two dev coproperties as real rows. Idempotent, owner connection, tests/dev only.
  await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.management_company_id', ${DEV_MANAGEMENT_COMPANY_ID}, true)`);
    await tx.execute(
      sql`insert into management_companies (id, legal_name) values (${DEV_MANAGEMENT_COMPANY_ID}::uuid, 'GestiaPH dev') on conflict (id) do nothing`,
    );
    for (const co of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
      await tx.execute(sql`select set_config('app.coproperty_id', ${co}, true)`);
      await tx.execute(
        sql`insert into coproperties (id, management_company_id, display_name, country_code)
            values (${co}::uuid, ${DEV_MANAGEMENT_COMPANY_ID}::uuid, ${`Dev ${co.slice(0, 1).toUpperCase()}`}, 'CO')
            on conflict (id) do nothing`,
      );
    }
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    await tx.delete(approvalRecord).where(eq(approvalRecord.copropertyId, DEV_COPROPERTY_A));
    await tx.execute(sql`delete from approval_consumption where coproperty_id = ${DEV_COPROPERTY_A}::uuid`);
    await tx.delete(approvalVote).where(eq(approvalVote.copropertyId, DEV_COPROPERTY_A));
    await tx.delete(approval).where(eq(approval.copropertyId, DEV_COPROPERTY_A));
    await tx.delete(approvalRequest).where(eq(approvalRequest.copropertyId, DEV_COPROPERTY_A));
    await seedApprovalFixtures(tx, DEV_COPROPERTY_A);
  });
}
