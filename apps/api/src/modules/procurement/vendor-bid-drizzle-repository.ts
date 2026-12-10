// M43 Drizzle implementation of VendorBidRepository over migration 0054_vendor_portal.sql.
// Every method runs under withUserContext (role gestiaph_app, app.user_id) plus app.coproperty_id, so FORCE RLS applies.
// Public methods (token lookup and submit) use the anonymous context; the token hash is the only scope they have.
//
// Limits of the schema, handled here and reflected in the port:
//   - vendor_bids has a RESTRICTIVE select policy (hidden until bid_openings exists): no RETURNING on it, no read-back
//     after a submit. Unique violations are mapped by constraint name (see submitBid).
//   - bid_openings references vendor_bids by (bid_id, coproperty_id). The FK check ignores RLS, so an opening of a
//     sealed bid works without a prior read, and an unknown or foreign bid fails with its FK constraint (not_found).
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { isForeignKeyViolation, isUniqueViolation, violatedConstraint } from "../../db/pg-errors.ts";
import { bidOpenings, eventStore, memberships, vendorBids, vendorInvitations } from "../../db/schema.ts";
import { appendEvents } from "../../events/event-store.ts";
import { recordAccessAudit } from "../../tenant/audit.ts";
import { withUserContext, type DbTx } from "../../tenant/rls.ts";
import { isBidClosed, VENDOR_ANONYMOUS_USER, VENDOR_COUNTRY_CODE } from "./vendor-bid-domain.ts";
import type {
  BidRecord,
  DomainEvent,
  InvitationRecord,
  NewBid,
  NewInvitation,
  OpenBidInput,
  OpenBidOutcome,
  SubmitBidOutcome,
  TenantRef,
  VendorAuditEntry,
  VendorBidRepository,
} from "./vendor-bid-repository.ts";

/** Context user for public (sessionless) statements. No vendor_accounts row can match it. */
export const PUBLIC_VENDOR_CONTEXT_USER = VENDOR_ANONYMOUS_USER;

/** Constraint names from migration 0054 (and 0010 for access_audit_log). Mapped by name, never by message text. */
export const CONSTRAINT = {
  invitationTokenUnique: "vendor_invitation_token_hash_unique",
  bidInvitationUnique: "vendor_bids_invitation_unique",
  bidIdempotencyUnique: "vendor_bids_idempotency_unique",
  openingBidUnique: "bid_openings_bid_unique",
  openingBidFk: "bid_openings_bid_same_coproperty_fk",
} as const;

/** Thrown inside a savepoint to undo the write when the invitation was consumed by a concurrent submit. */
class InvitationConsumed extends Error {
  constructor() {
    super("vendor invitation already consumed");
    this.name = "InvitationConsumed";
  }
}

/** Thrown inside the opening's transaction when an opener is not a member with the declared role. Rolls back. */
class OpenerNotMember extends Error {
  constructor() {
    super("opener is not a member with the declared role");
    this.name = "OpenerNotMember";
  }
}

async function setTokenHash(tx: DbTx, tokenHash: string): Promise<void> {
  await tx.execute(sql`select set_config('app.vendor_invitation_token_hash', ${tokenHash}, true)`);
}

async function setCopropertyScope(tx: DbTx, copropertyId: string): Promise<void> {
  await tx.execute(sql`select set_config('app.coproperty_id', ${copropertyId}, true)`);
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
  documentRef: string | null;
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
    documentRef: row.documentRef ?? "",
    idempotencyKey: row.idempotencyKey,
    submittedAt: row.submittedAt,
    openedAt: row.openedAt,
    openedByRoleA: row.openedByRoleA,
    openedByRoleB: row.openedByRoleB,
    openedByUserIdA: row.openedByUserIdA,
    openedByUserIdB: row.openedByUserIdB,
  };
}

const joinedBidColumns = {
  id: vendorBids.id,
  copropertyId: vendorBids.copropertyId,
  invitationId: vendorBids.invitationId,
  amountMinor: vendorBids.amountMinor,
  currency: vendorBids.currency,
  documentRef: vendorBids.documentRef,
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
            amountMinor: bid.amountMinor,
            currency: bid.currency,
            documentRef: bid.documentRef,
            sealedPayloadRef: bid.sealedPayloadRef,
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
          // Each unique index has its own answer: a used invitation is already_submitted, a reused key is a conflict.
          const constraint = violatedConstraint(err);
          if (constraint === CONSTRAINT.bidInvitationUnique || constraint === CONSTRAINT.invitationTokenUnique) {
            return { kind: "already_submitted" } as const;
          }
          if (constraint === CONSTRAINT.bidIdempotencyUnique) return { kind: "idempotency_key_conflict" } as const;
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

  async openBid(input: OpenBidInput, events: readonly DomainEvent[], audit: VendorAuditEntry): Promise<OpenBidOutcome> {
    const { tenant } = input;
    return withUserContext(tenant.userId, async (tx) => {
      await setCopropertyScope(tx, tenant.copropertyId);
      try {
        await tx.transaction(async (sub) => {
          // Both openers must be members of this coproperty with the role declared for their slot. memberships is
          // read under RLS (memberships_tenant_isolation), so a user of another coproperty has no row here.
          const rows = await sub
            .select({ userId: memberships.userId, roles: memberships.roles })
            .from(memberships)
            .where(
              and(
                eq(memberships.copropertyId, tenant.copropertyId),
                inArray(memberships.userId, [input.openedByUserIdA, input.openedByUserIdB]),
              ),
            );
          const rolesOf = new Map(rows.map((row) => [row.userId, row.roles]));
          const openerOk = (userId: string, role: string) => (rolesOf.get(userId) ?? []).includes(role);
          if (!openerOk(input.openedByUserIdA, input.openedByRoleA) || !openerOk(input.openedByUserIdB, input.openedByRoleB)) {
            throw new OpenerNotMember();
          }

          await sub.insert(bidOpenings).values({
            copropertyId: tenant.copropertyId,
            bidId: input.bidId,
            openedByRoleA: input.openedByRoleA,
            openedByRoleB: input.openedByRoleB,
            openedByUserIdA: input.openedByUserIdA,
            openedByUserIdB: input.openedByUserIdB,
            openedAt: input.openedAt,
          });
          await appendAll(sub, tenant.copropertyId, VENDOR_COUNTRY_CODE, events, (streamId) =>
            currentStreamVersion(sub, tenant.copropertyId, streamId),
          );
          await appendAudit(sub, audit);
        });
      } catch (err) {
        if (err instanceof OpenerNotMember) return { kind: "opener_not_member" } as const;
        if (isUniqueViolation(err) && violatedConstraint(err) === CONSTRAINT.openingBidUnique) {
          return { kind: "already_opened" } as const;
        }
        if (isForeignKeyViolation(err) && violatedConstraint(err) === CONSTRAINT.openingBidFk) {
          return { kind: "not_found" } as const;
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
      if (!row) return { kind: "not_found" } as const;
      return { kind: "opened", bid: toBidRecord(row as JoinedBidRow) } as const;
    });
  }
}
