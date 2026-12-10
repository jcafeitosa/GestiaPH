// M43 Drizzle implementation of VendorBidRepository over migration 0054_vendor_portal.sql.
// Every method runs under withUserContext (role gestiaph_app, app.user_id) plus app.coproperty_id, so FORCE RLS applies.
// Public methods (token lookup and submit) use the anonymous context; the token hash is the only scope they have.
//
// Limits of the schema, handled here and reflected in the port:
//   - vendor_bids has a RESTRICTIVE select policy (hidden until bid_openings exists): no RETURNING on it, no read-back
//     after a submit, and a unique violation is reported as already_submitted.
//   - bid_openings references vendor_bids by (bid_id, coproperty_id). The FK check ignores RLS, so an opening of a
//     sealed bid works without a prior read, and an unknown or foreign bid fails with 23503 (not_found).
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { isForeignKeyViolation, isUniqueViolation } from "../../db/pg-errors.ts";
import { bidOpenings, eventStore, vendorBids, vendorInvitations } from "../../db/schema.ts";
import { appendEvents } from "../../events/event-store.ts";
import { withUserContext, type DbTx } from "../../tenant/rls.ts";
import { isBidClosed, VENDOR_COUNTRY_CODE } from "./vendor-bid-domain.ts";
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
  VendorBidRepository,
} from "./vendor-bid-repository.ts";

/** Context user for public (sessionless) statements. No vendor_accounts row can match it. */
export const PUBLIC_VENDOR_CONTEXT_USER = "vendor-portal:anonymous";

/** Thrown inside a savepoint to undo the write when the invitation was consumed by a concurrent submit. */
class InvitationConsumed extends Error {
  constructor() {
    super("vendor invitation already consumed");
    this.name = "InvitationConsumed";
  }
}

async function setTokenHash(tx: DbTx, tokenHash: string): Promise<void> {
  await tx.execute(sql`select set_config('app.vendor_invitation_token_hash', ${tokenHash}, true)`);
}

async function setCopropertyScope(tx: DbTx, copropertyId: string): Promise<void> {
  await tx.execute(sql`select set_config('app.coproperty_id', ${copropertyId}, true)`);
}

/**
 * Migration 0054 stores the consejo roles as 'presidente' and 'secretario' (bid_openings_roles_check). The domain and the
 * Role ids use presidente_consejo and secretario_consejo. The repository translates at the boundary; see spec M43 §9.
 */
const STORED_ROLE: Record<string, string> = { presidente_consejo: "presidente", secretario_consejo: "secretario" };
const DOMAIN_ROLE: Record<string, string> = { presidente: "presidente_consejo", secretario: "secretario_consejo" };

function storedRole(role: string): string {
  return STORED_ROLE[role] ?? role;
}

function domainRole(role: string): string {
  return DOMAIN_ROLE[role] ?? role;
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
    openedByRoleA: domainRole(row.openedByRoleA),
    openedByRoleB: domainRole(row.openedByRoleB),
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

  async createInvitation(invitation: NewInvitation, events: readonly DomainEvent[]): Promise<InvitationRecord> {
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
        // Savepoint: the used_at update, the bid insert and the events succeed or roll back together.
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
        });
      } catch (err) {
        if (err instanceof InvitationConsumed || isUniqueViolation(err)) return { kind: "already_submitted" } as const;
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

  async openBid(input: OpenBidInput, events: readonly DomainEvent[]): Promise<OpenBidOutcome> {
    const { tenant } = input;
    return withUserContext(tenant.userId, async (tx) => {
      await setCopropertyScope(tx, tenant.copropertyId);
      try {
        await tx.transaction(async (sub) => {
          await sub.insert(bidOpenings).values({
            copropertyId: tenant.copropertyId,
            bidId: input.bidId,
            openedByRoleA: storedRole(input.openedByRoleA),
            openedByRoleB: storedRole(input.openedByRoleB),
            openedByUserIdA: input.openedByUserIdA,
            openedByUserIdB: input.openedByUserIdB,
            openedAt: input.openedAt,
          });
          await appendAll(sub, tenant.copropertyId, VENDOR_COUNTRY_CODE, events, (streamId) =>
            currentStreamVersion(sub, tenant.copropertyId, streamId),
          );
        });
      } catch (err) {
        if (isUniqueViolation(err)) return { kind: "already_opened" } as const;
        if (isForeignKeyViolation(err)) return { kind: "not_found" } as const;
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
