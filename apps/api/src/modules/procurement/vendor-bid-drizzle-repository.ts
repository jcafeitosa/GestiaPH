// M43 Drizzle implementation of VendorBidRepository over migration 0085_vendor_portal.sql.
// Every method runs under withUserContext (role gestiaph_app, app.user_id) plus app.coproperty_id, so FORCE RLS applies.
// Public methods (token lookup and submit) use the anonymous context; the token hash is the only scope they have.
//
// Limits of the schema, handled here and reflected in the port:
//   - vendor_bids has a RESTRICTIVE select policy (hidden until bid_openings exists): no RETURNING on it, no read-back
//     after a submit. Unique violations are mapped by constraint name (see submitBid).
//   - bid_opening_approvals and bid_openings reference vendor_bids by (bid_id, coproperty_id). The FK check ignores RLS, so
//     a request on a sealed bid works without a prior read, and an unknown or foreign bid fails with its FK (not_found).
//   - The sealed payload (amount, document reference) is read only by the countersignature transaction: it sets
//     app.vendor_countersign_bid_id for that one bid, which the restrictive policy admits (see migration 0085). The
//     decryption runs inside that transaction; a failure rolls the approval back and the bid stays sealed.
//   - The opening is two steps (D-12). Each step checks the memberships of its opener under FOR SHARE in the same
//     transaction as its write, so a role cannot be revoked between the check and the write. gestiaph_app has no UPDATE
//     on memberships (0082), so the lock is taken by SECURITY DEFINER functions: vendor_lock_opener_membership in step 1
//     (the session user only), vendor_open_bid in step 2 (both openers).
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { isForeignKeyViolation, isUniqueViolation, violatedConstraint } from "../../db/pg-errors.ts";
import { bidOpeningApprovals, bidOpenings, eventStore, memberships, vendorBids, vendorInvitations } from "../../db/schema.ts";
import { appendEvents } from "../../events/event-store.ts";
import { recordAccessAudit } from "../../tenant/audit.ts";
import { withUserContext, type DbTx } from "../../tenant/rls.ts";
import {
  checkBidOpening,
  isBidClosed,
  isOpeningAllowed,
  OPENING_ROLES,
  VENDOR_ANONYMOUS_USER,
  VENDOR_COUNTRY_CODE,
} from "./vendor-bid-domain.ts";
import { BidSealError } from "./vendor-bid-seal.ts";
import {
  countersignDecision,
  openingRefusalAudit,
  type OpeningParties,
  type UnsealedBid,
  type BidRecord,
  type CountersignInput,
  type CountersignOutcome,
  type DomainEvent,
  type InvitationRecord,
  type NewBid,
  type NewInvitation,
  type OpeningApproval,
  type PendingOpening,
  type RequestOpeningInput,
  type RequestOpeningOutcome,
  type SubmitBidOutcome,
  type TenantRef,
  type VendorAuditEntry,
  type VendorBidRepository,
} from "./vendor-bid-repository.ts";

/** Context user for public (sessionless) statements. No vendor_accounts row can match it. */
export const PUBLIC_VENDOR_CONTEXT_USER = VENDOR_ANONYMOUS_USER;

/** Constraint names from migration 0085 (and 0010 for access_audit_log). Mapped by name, never by message text. */
export const CONSTRAINT = {
  invitationTokenUnique: "vendor_invitation_token_hash_unique",
  bidInvitationUnique: "vendor_bids_invitation_unique",
  bidIdempotencyUnique: "vendor_bids_idempotency_unique",
  approvalBidUnique: "bid_opening_approvals_bid_unique",
  approvalBidFk: "bid_opening_approvals_bid_same_coproperty_fk",
  openingBidUnique: "bid_openings_bid_unique",
} as const;

/**
 * Refusals raised by the opening gate, by constraint name: the trigger bid_openings_require_closed_invitation and
 * vendor_open_bid (migration 0085). Each maps to the outcome the use case reports. An unmapped name is a real error.
 */
const OPENING_REFUSALS: Readonly<
  Record<
    string,
    "not_requested" | "expired" | "dual_approval_required" | "opener_not_member" | "not_consejo" | "before_close" | "commitment_mismatch"
  >
> = {
  "vendor_consume_bid_approval.not_requested": "not_requested",
  "vendor_consume_bid_approval.expired": "expired",
  "vendor_consume_bid_approval.countersigner_mismatch": "opener_not_member",
  "vendor_consume_bid_approval.dual_approval_required": "dual_approval_required",
  "vendor_consume_bid_approval.not_consejo": "not_consejo",
  "vendor_open_bid.not_requested": "not_requested",
  "vendor_open_bid.approval_mismatch": "not_requested",
  "vendor_open_bid.expired": "expired",
  "vendor_open_bid.dual_approval_required": "dual_approval_required",
  "vendor_open_bid.opener_not_member": "opener_not_member",
  "vendor_open_bid.forbidden_role": "opener_not_member",
  "vendor_open_bid.countersigner_mismatch": "opener_not_member",
  "vendor_open_bid.before_close": "before_close",
  "vendor_open_bid.commitment_mismatch": "commitment_mismatch",
  "bid_openings_after_close": "before_close",
};

/** Transaction-local GUC that opens the countersignature path to one sealed row (migration 0085 policy). */
export const COUNTERSIGN_BID_SETTING = "app.vendor_countersign_bid_id";

/** Thrown inside a savepoint to undo the write when the invitation was consumed by a concurrent submit. */
class InvitationConsumed extends Error {
  constructor() {
    super("vendor invitation already consumed");
    this.name = "InvitationConsumed";
  }
}

/** Thrown inside a countersignature's transaction to roll it back, so the pending approval stays pending. */
class CountersignRefused extends Error {
  constructor(
    readonly outcome:
      | "not_requested"
      | "expired"
      | "dual_approval_required"
      | "opener_not_member"
      | "not_consejo"
      | "already_opened"
      | "before_close"
      | "commitment_mismatch"
      | "unseal_failed",
  ) {
    super(`countersignature refused: ${outcome}`);
    this.name = "CountersignRefused";
  }
}

async function setTokenHash(tx: DbTx, tokenHash: string): Promise<void> {
  await tx.execute(sql`select set_config('app.vendor_invitation_token_hash', ${tokenHash}, true)`);
}

async function setCountersignBid(tx: DbTx, bidId: string): Promise<void> {
  await tx.execute(sql`select set_config(${COUNTERSIGN_BID_SETTING}, ${bidId}, true)`);
}

/**
 * Reads the sealed row of one bid for the countersignature. The GUC opens the restrictive policy for this bid only, and
 * it is cleared right after the read (set to '', which the policy reads as no bid), so the rest of the transaction runs
 * without it. A foreign-tenant bid id in the GUC still reads nothing: the tenant policy requires the coproperty.
 */
export async function readSealedRow(tx: DbTx, copropertyId: string, bidId: string) {
  await setCountersignBid(tx, bidId);
  // closes_at comes with the row: the window is checked before the payload is opened (CEO decision, RN-4).
  const [sealed] = await tx
    .select({
      id: vendorBids.id,
      copropertyId: vendorBids.copropertyId,
      invitationId: vendorBids.invitationId,
      sealedPayloadEnc: vendorBids.sealedPayloadEnc,
      keyVersion: vendorBids.keyVersion,
      bidCommitment: vendorBids.bidCommitment,
      idempotencyKey: vendorBids.idempotencyKey,
      submittedAt: vendorBids.submittedAt,
      closesAt: vendorInvitations.closesAt,
    })
    .from(vendorBids)
    .innerJoin(vendorInvitations, eq(vendorInvitations.id, vendorBids.invitationId))
    .where(and(eq(vendorBids.id, bidId), eq(vendorBids.copropertyId, copropertyId)))
    .limit(1);
  await setCountersignBid(tx, "");
  return sealed;
}

async function setCopropertyScope(tx: DbTx, copropertyId: string): Promise<void> {
  await tx.execute(sql`select set_config('app.coproperty_id', ${copropertyId}, true)`);
}

/**
 * Drizzle's query error puts the statement's parameters in its message ("Failed query: ... params: ..."), and the global
 * error handler logs err.message. The opening statement carries the amount and the document reference, so its failures
 * are rethrown without the parameters: a bare error whose cause is the driver error (which keeps the SQLSTATE and the
 * constraint name for the refusal mapping). Logs then never carry a value of the sealed bid (CISO P2, canary test).
 */
export function withoutQueryParams(err: unknown): unknown {
  if (!(err instanceof Error) || !err.message.startsWith("Failed query:")) return err;
  const sanitized = new Error("the database refused the statement");
  sanitized.name = "DatabaseStatementError";
  sanitized.cause = (err as { cause?: unknown }).cause;
  return sanitized;
}

/** Stream per aggregate: invitations and bids each get one stream, so the version check is per aggregate. */
function streamIdOf(event: DomainEvent): string {
  return event.topic.startsWith("vendor.invitation.")
    ? `vendor_invitation:${event.payload.invitation_id}`
    : `vendor_bid:${event.payload.bid_id}`;
}

async function appendAll(
  tx: DbTx,
  copropertyId: string,
  countryCode: string,
  events: readonly DomainEvent[],
  expectedVersion: (streamId: string) => Promise<number>,
): Promise<void> {
  for (const event of events) {
    const streamId = streamIdOf(event);
    await appendEvents(tx, {
      copropertyId,
      countryCode,
      streamId,
      expectedVersion: await expectedVersion(streamId),
      events: [{ type: event.topic, payload: { ...event.payload } }],
    });
  }
}

/** One audit row in the same transaction as the state change (access_audit_log, no IP: the trail holds no PII here). */
async function appendAudit(tx: DbTx, audit: VendorAuditEntry): Promise<void> {
  await recordAccessAudit(tx, {
    userId: audit.userId,
    copropertyId: audit.copropertyId,
    countryCode: audit.countryCode,
    action: audit.action,
    ip: null,
    details: audit.details,
  });
}

async function currentStreamVersion(tx: DbTx, copropertyId: string, streamId: string): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(and(eq(eventStore.copropertyId, copropertyId), eq(eventStore.streamId, streamId)));
  return Number(row?.max ?? 0);
}

type JoinedBidRow = {
  id: string;
  copropertyId: string;
  invitationId: string;
  amountMinor: number;
  currency: string;
  documentRef: string;
  idempotencyKey: string;
  submittedAt: Date;
  openedAt: Date;
  openedByRoleA: string;
  openedByRoleB: string;
  openedByUserIdA: string;
  openedByUserIdB: string;
};

function toBidRecord(row: JoinedBidRow): BidRecord {
  return {
    id: row.id,
    copropertyId: row.copropertyId,
    invitationId: row.invitationId,
    amountMinor: Number(row.amountMinor),
    currency: row.currency,
    documentRef: row.documentRef,
    idempotencyKey: row.idempotencyKey,
    submittedAt: row.submittedAt,
    openedAt: row.openedAt,
    openedByRoleA: row.openedByRoleA,
    openedByRoleB: row.openedByRoleB,
    openedByUserIdA: row.openedByUserIdA,
    openedByUserIdB: row.openedByUserIdB,
  };
}

const approvalColumns = {
  bidId: bidOpeningApprovals.bidId,
  copropertyId: bidOpeningApprovals.copropertyId,
  openerUserId: bidOpeningApprovals.openerUserId,
  openerRole: bidOpeningApprovals.openerRole,
  idempotencyKey: bidOpeningApprovals.idempotencyKey,
  requestedAt: bidOpeningApprovals.requestedAt,
  expiresAt: bidOpeningApprovals.expiresAt,
};

function toApproval(row: OpeningApproval): OpeningApproval {
  return {
    bidId: row.bidId,
    copropertyId: row.copropertyId,
    openerUserId: row.openerUserId,
    openerRole: row.openerRole,
    idempotencyKey: row.idempotencyKey,
    requestedAt: row.requestedAt,
    expiresAt: row.expiresAt,
  };
}

/** Opened bids: the amount, currency and reference come from bid_openings (revealed), never from the sealed row. */
const joinedBidColumns = {
  id: vendorBids.id,
  copropertyId: vendorBids.copropertyId,
  invitationId: vendorBids.invitationId,
  amountMinor: bidOpenings.amountMinor,
  currency: bidOpenings.currency,
  documentRef: bidOpenings.documentRef,
  idempotencyKey: vendorBids.idempotencyKey,
  submittedAt: vendorBids.submittedAt,
  openedAt: bidOpenings.openedAt,
  openedByRoleA: bidOpenings.openedByRoleA,
  openedByRoleB: bidOpenings.openedByRoleB,
  openedByUserIdA: bidOpenings.openedByUserIdA,
  openedByUserIdB: bidOpenings.openedByUserIdB,
};

export class DrizzleVendorBidRepository implements VendorBidRepository {
  async findInvitationByTokenHash(tokenHash: string): Promise<InvitationRecord | null> {
    return withUserContext(PUBLIC_VENDOR_CONTEXT_USER, async (tx) => {
      await setTokenHash(tx, tokenHash);
      const [row] = await tx
        .select({
          id: vendorInvitations.id,
          copropertyId: vendorInvitations.copropertyId,
          scopeTitle: vendorInvitations.scopeTitle,
          closesAt: vendorInvitations.closesAt,
          expiresAt: vendorInvitations.expiresAt,
          usedAt: vendorInvitations.usedAt,
        })
        .from(vendorInvitations)
        .where(eq(vendorInvitations.tokenHash, tokenHash))
        .limit(1);
      return row ?? null;
    });
  }

  async createInvitation(
    invitation: NewInvitation,
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<InvitationRecord> {
    return withUserContext(invitation.createdBy, async (tx) => {
      await setCopropertyScope(tx, invitation.copropertyId);
      await tx.insert(vendorInvitations).values({
        id: invitation.id,
        copropertyId: invitation.copropertyId,
        tokenHash: invitation.tokenHash,
        scopeTitle: invitation.scopeTitle,
        contactEmail: invitation.contactEmail,
        closesAt: invitation.closesAt,
        expiresAt: invitation.expiresAt,
        createdBy: invitation.createdBy,
        countryCode: invitation.countryCode,
      });
      await appendAll(tx, invitation.copropertyId, invitation.countryCode, events, async () => 0);
      await appendAudit(tx, audit);
      return {
        id: invitation.id,
        copropertyId: invitation.copropertyId,
        scopeTitle: invitation.scopeTitle,
        closesAt: invitation.closesAt,
        expiresAt: invitation.expiresAt,
        usedAt: null,
      };
    });
  }

  async submitBid(
    input: { tokenHash: string; invitationId: string; now: Date; bid: NewBid },
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<SubmitBidOutcome> {
    const { bid } = input;
    return withUserContext(PUBLIC_VENDOR_CONTEXT_USER, async (tx) => {
      // Re-check under the token: the service-side pre-check is not enough on its own (races, clock).
      await setTokenHash(tx, input.tokenHash);
      const [row] = await tx
        .select({
          id: vendorInvitations.id,
          copropertyId: vendorInvitations.copropertyId,
          closesAt: vendorInvitations.closesAt,
          expiresAt: vendorInvitations.expiresAt,
          usedAt: vendorInvitations.usedAt,
        })
        .from(vendorInvitations)
        .where(eq(vendorInvitations.tokenHash, input.tokenHash))
        .limit(1);
      if (!row || row.id !== input.invitationId || row.copropertyId !== bid.copropertyId) {
        return { kind: "invitation_unavailable" } as const;
      }
      if (row.usedAt !== null) return { kind: "already_submitted" } as const;
      if (row.expiresAt.getTime() <= input.now.getTime()) return { kind: "invitation_unavailable" } as const;
      if (isBidClosed(row.closesAt, input.now)) return { kind: "closed" } as const;

      await setCopropertyScope(tx, row.copropertyId);
      try {
        // Savepoint: the used_at update, the bid insert, the events and the audit row succeed or roll back together.
        await tx.transaction(async (sub) => {
          const consumed = await sub
            .update(vendorInvitations)
            .set({ usedAt: input.now })
            .where(
              and(
                eq(vendorInvitations.id, input.invitationId),
                isNull(vendorInvitations.usedAt),
                gt(vendorInvitations.expiresAt, input.now),
              ),
            )
            .returning({ id: vendorInvitations.id });
          if (consumed.length === 0) throw new InvitationConsumed();

          // No RETURNING: the restrictive select policy hides the row until its opening exists.
          await sub.insert(vendorBids).values({
            id: bid.id,
            copropertyId: bid.copropertyId,
            invitationId: bid.invitationId,
            sealedPayloadEnc: bid.sealedPayloadEnc,
            keyVersion: bid.keyVersion,
            bidCommitment: bid.bidCommitment,
            idempotencyKey: bid.idempotencyKey,
            submittedAt: bid.submittedAt,
            countryCode: bid.countryCode,
          });
          // The submit opens a new bid stream, so its expected version is 0.
          await appendAll(sub, bid.copropertyId, bid.countryCode, events, async () => 0);
          await appendAudit(sub, audit);
        });
      } catch (err) {
        if (err instanceof InvitationConsumed) return { kind: "already_submitted" } as const;
        if (isUniqueViolation(err)) {
          // One bid per invitation, and the key is unique per invitation: both mean this link has already submitted.
          const constraint = violatedConstraint(err);
          if (
            constraint === CONSTRAINT.bidInvitationUnique ||
            constraint === CONSTRAINT.bidIdempotencyUnique ||
            constraint === CONSTRAINT.invitationTokenUnique
          ) {
            return { kind: "already_submitted" } as const;
          }
        }
        throw err;
      }
      return { kind: "created", bidId: bid.id, submittedAt: bid.submittedAt } as const;
    });
  }

  async listOpenedBids(tenant: TenantRef): Promise<BidRecord[]> {
    return withUserContext(tenant.userId, async (tx) => {
      await setCopropertyScope(tx, tenant.copropertyId);
      const rows = await tx
        .select(joinedBidColumns)
        .from(vendorBids)
        .innerJoin(bidOpenings, eq(bidOpenings.bidId, vendorBids.id))
        .where(eq(vendorBids.copropertyId, tenant.copropertyId))
        .orderBy(bidOpenings.openedAt);
      return rows.map((row) => toBidRecord(row as JoinedBidRow));
    });
  }

  async requestOpening(
    input: RequestOpeningInput,
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<RequestOpeningOutcome> {
    const { tenant } = input;
    return withUserContext(tenant.userId, async (tx) => {
      await setCopropertyScope(tx, tenant.copropertyId);
      // The session user's own membership, locked (FOR SHARE) until this transaction ends, and whether it holds the
      // declared role. The lock is taken inside vendor_lock_opener_membership (migration 0085): gestiaph_app has no
      // UPDATE on memberships, FOR SHARE needs it. The function reads app.user_id, so it cannot check another user.
      const lock = await tx.execute(
        sql`select vendor_lock_opener_membership(${tenant.copropertyId}::uuid, ${input.openerRole}::text) as ok`,
      );
      if (!(lock[0] as { ok: boolean }).ok) return { kind: "opener_not_member" } as const;

      const [pending] = await tx
        .select(approvalColumns)
        .from(bidOpeningApprovals)
        .where(and(eq(bidOpeningApprovals.bidId, input.bidId), eq(bidOpeningApprovals.copropertyId, tenant.copropertyId)))
        .limit(1);
      if (pending) {
        if (pending.expiresAt.getTime() > input.requestedAt.getTime()) {
          const sameRequest = pending.openerUserId === tenant.userId && pending.idempotencyKey === input.idempotencyKey;
          return sameRequest
            ? ({ kind: "replayed", approval: toApproval(pending) } as const)
            : ({ kind: "already_requested" } as const);
        }
        // An expired approval is replaced by this request. The app role cannot DELETE: vendor_replace_expired_bid_approval
        // removes it only when it has expired, and writes the vendor.bid.open_request_cancelled row in this transaction.
        await tx.execute(
          sql`select vendor_replace_expired_bid_approval(${tenant.copropertyId}::uuid, ${input.bidId}::uuid, ${tenant.userId}::text, ${input.openerRole}::text)`,
        );
      }

      const [opened] = await tx
        .select({ id: bidOpenings.id })
        .from(bidOpenings)
        .where(and(eq(bidOpenings.bidId, input.bidId), eq(bidOpenings.copropertyId, tenant.copropertyId)))
        .limit(1);
      if (opened) return { kind: "already_opened" } as const;

      try {
        const [row] = await tx.transaction(async (sub) => {
          const inserted = await sub
            .insert(bidOpeningApprovals)
            .values({
              copropertyId: tenant.copropertyId,
              bidId: input.bidId,
              openerUserId: tenant.userId,
              openerRole: input.openerRole,
              idempotencyKey: input.idempotencyKey,
              requestedAt: input.requestedAt,
              expiresAt: input.expiresAt,
            })
            .returning(approvalColumns);
          await appendAll(sub, tenant.copropertyId, VENDOR_COUNTRY_CODE, events, (streamId) =>
            currentStreamVersion(sub, tenant.copropertyId, streamId),
          );
          await appendAudit(sub, audit);
          return inserted;
        });
        return { kind: "requested", approval: toApproval(row!) } as const;
      } catch (err) {
        if (isForeignKeyViolation(err) && violatedConstraint(err) === CONSTRAINT.approvalBidFk) {
          return { kind: "not_found" } as const;
        }
        if (isUniqueViolation(err) && violatedConstraint(err) === CONSTRAINT.approvalBidUnique) {
          return { kind: "already_requested" } as const;
        }
        throw err;
      }
    });
  }

  async countersignOpening(
    input: CountersignInput,
    events: readonly DomainEvent[],
    /** Not written here: vendor_open_bid writes the vendor.bid.open row in the same statement as the opening. */
    _audit: VendorAuditEntry,
  ): Promise<CountersignOutcome> {
    const { tenant } = input;
    return withUserContext(tenant.userId, async (tx) => {
      await setCopropertyScope(tx, tenant.copropertyId);
      // The openers as far as they are known. Filled in as the checks pass; read by the refusal audit below (outside the
      // rolled-back savepoint), so a refused attempt records the reason and both openers when known.
      const parties: OpeningParties = {};
      try {
        await tx.transaction(async (sub) => {
          const [opened] = await sub
            .select({ id: bidOpenings.id })
            .from(bidOpenings)
            .where(and(eq(bidOpenings.bidId, input.bidId), eq(bidOpenings.copropertyId, tenant.copropertyId)))
            .limit(1);
          if (opened) throw new CountersignRefused("already_opened");

          // The countersign role is B's consejo role that differs from the opener's (the approval's role_b expectation). It is
          // read here only to declare it to vendor_consume_bid_approval, which checks it again under FOR SHARE. No pending
          // approval: not_requested. B holds no consejo role here: not_consejo (403). B holds only the opener's role: 409.
          const [pending] = await sub
            .select({ openerRole: bidOpeningApprovals.openerRole })
            .from(bidOpeningApprovals)
            .where(and(eq(bidOpeningApprovals.bidId, input.bidId), eq(bidOpeningApprovals.copropertyId, tenant.copropertyId)))
            .limit(1);
          if (!pending) throw new CountersignRefused("not_requested");
          const [own] = await sub
            .select({ roles: memberships.roles })
            .from(memberships)
            .where(and(eq(memberships.copropertyId, tenant.copropertyId), eq(memberships.userId, tenant.userId)))
            .limit(1);
          const consejoOfB = OPENING_ROLES.filter((role) => (own?.roles ?? []).includes(role));
          if (consejoOfB.length === 0) throw new CountersignRefused("not_consejo");
          const declaredRoleB = consejoOfB.find((role) => role !== pending.openerRole);
          if (!declaredRoleB) throw new CountersignRefused("dual_approval_required");

          // First step: consume the pending approval (the app role has no DELETE). It re-checks the scope, the countersigner
          // (the session user), the declared consejo role, and that the approval is pending and unexpired, then deletes it and
          // returns its opener. A refusal raises (mapped below by constraint name) and the savepoint keeps the approval pending.
          const [consumed] = (await sub.execute(
            sql`select opener_user_id, opener_role from vendor_consume_bid_approval(${tenant.copropertyId}::uuid, ${input.bidId}::uuid, ${tenant.userId}::text, ${declaredRoleB}::text)`,
          )) as unknown as Array<{ opener_user_id: string; opener_role: string }>;
          if (!consumed) throw new CountersignRefused("not_requested");
          const approval = { openerUserId: consumed.opener_user_id, openerRole: consumed.opener_role };
          parties.openerUserIdA = approval.openerUserId;
          parties.openerRoleA = approval.openerRole;

          // Both openers' roles, read to pick B's role. A plain read is enough: vendor_open_bid re-checks both
          // memberships under FOR SHARE (as owner, migration 0085) before it writes, so a change in between fails the opening.
          const rows = await sub
            .select({ userId: memberships.userId, roles: memberships.roles })
            .from(memberships)
            .where(
              and(
                eq(memberships.copropertyId, tenant.copropertyId),
                inArray(memberships.userId, [approval.openerUserId, tenant.userId]),
              ),
            );
          const rolesOf = new Map(rows.map((row) => [row.userId, row.roles]));
          const decision = countersignDecision(
            approval,
            tenant.userId,
            rolesOf.get(approval.openerUserId) ?? [],
            rolesOf.get(tenant.userId) ?? [],
          );
          if (!decision.ok) {
            throw new CountersignRefused(decision.error === "dual_approval_required" ? "dual_approval_required" : decision.error);
          }
          // The domain rule is checked on the stored pair as well, so the table's checks and the code agree.
          const pair = checkBidOpening(approval.openerRole, decision.roleB, approval.openerUserId, tenant.userId);
          if (!pair.ok) throw new CountersignRefused("dual_approval_required");
          parties.openerRoleB = decision.roleB;

          // The sealed row is hidden from every session until a bid_openings row exists. This transaction opens the
          // policy for this one bid and reads it. The window is checked before the payload is opened.
          const sealed = await readSealedRow(sub, tenant.copropertyId, input.bidId);
          if (!sealed) throw new CountersignRefused("not_requested");
          if (!isOpeningAllowed(sealed.closesAt, input.now)) throw new CountersignRefused("before_close");
          let revealed: UnsealedBid;
          try {
            revealed = input.unseal(sealed);
          } catch (err) {
            // A commitment that does not match the values (P1a), or a payload that does not open (tampered, moved or an
            // unknown key). Either way the whole transaction rolls back, so the approval stays pending.
            const commitmentMismatch = err instanceof BidSealError && err.reason === "commitment_mismatch";
            throw new CountersignRefused(commitmentMismatch ? "commitment_mismatch" : "unseal_failed");
          }

          // The one writer of bid_openings (migration 0085): it consumes the approval, re-checks the scope, the pair, the
          // memberships, the window and the commitment, inserts the opening and writes the vendor.bid.open audit row, all
          // or nothing. The commitment passed is the one verified above; the function compares it with the stored value.
          try {
            await sub.execute(
              sql`select vendor_open_bid(
                ${tenant.copropertyId}::uuid,
                ${input.bidId}::uuid,
                ${approval.openerRole}::text,
                ${approval.openerUserId}::text,
                ${decision.roleB}::text,
                ${tenant.userId}::text,
                ${revealed.amountMinor}::bigint,
                ${revealed.currency}::char(3),
                ${revealed.documentRef}::text,
                ${revealed.commitment}::text
              )`,
            );
          } catch (err) {
            // The parameters of this statement are the amount and the document reference: never let them reach a log.
            throw withoutQueryParams(err);
          }
          await appendAll(sub, tenant.copropertyId, VENDOR_COUNTRY_CODE, events, (streamId) =>
            currentStreamVersion(sub, tenant.copropertyId, streamId),
          );
        });
      } catch (err) {
        // The savepoint rolled the opening back; the refusal audit row is written outside it, so the refusal is recorded.
        if (err instanceof CountersignRefused) {
          await appendAudit(tx, openingRefusalAudit(tenant, input.bidId, err.outcome, parties));
          return { kind: err.outcome } as const;
        }
        const refusal = violatedConstraint(err);
        const refused = refusal === undefined ? undefined : OPENING_REFUSALS[refusal];
        if (refused !== undefined) {
          await appendAudit(tx, openingRefusalAudit(tenant, input.bidId, refused, parties));
          return { kind: refused } as const;
        }
        if (isUniqueViolation(err) && violatedConstraint(err) === CONSTRAINT.openingBidUnique) {
          await appendAudit(tx, openingRefusalAudit(tenant, input.bidId, "already_opened", parties));
          return { kind: "already_opened" } as const;
        }
        throw err;
      }

      // The opening row now exists in this transaction, so the restrictive policy lets the bid be read.
      const [row] = await tx
        .select(joinedBidColumns)
        .from(vendorBids)
        .innerJoin(bidOpenings, eq(bidOpenings.bidId, vendorBids.id))
        .where(and(eq(vendorBids.id, input.bidId), eq(vendorBids.copropertyId, tenant.copropertyId)))
        .limit(1);
      if (!row) return { kind: "not_requested" } as const;
      return { kind: "opened", bid: toBidRecord(row as JoinedBidRow) } as const;
    });
  }

  async listPendingOpenings(tenant: TenantRef, now: Date): Promise<PendingOpening[]> {
    return withUserContext(tenant.userId, async (tx) => {
      await setCopropertyScope(tx, tenant.copropertyId);
      const rows = await tx
        .select({
          bidId: bidOpeningApprovals.bidId,
          openerRole: bidOpeningApprovals.openerRole,
          requestedAt: bidOpeningApprovals.requestedAt,
          expiresAt: bidOpeningApprovals.expiresAt,
          requestedByUserId: bidOpeningApprovals.openerUserId,
        })
        .from(bidOpeningApprovals)
        .where(
          and(
            eq(bidOpeningApprovals.copropertyId, tenant.copropertyId),
            gt(bidOpeningApprovals.expiresAt, now),
            sql`not exists (select 1 from ${bidOpenings} as o where o.bid_id = ${bidOpeningApprovals.bidId})`,
          ),
        )
        .orderBy(bidOpeningApprovals.requestedAt);
      return rows;
    });
  }
}
