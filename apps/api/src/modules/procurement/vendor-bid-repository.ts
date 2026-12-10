// M43 persistence port for the vendor portal (spec §5-§7). Pure contract plus an in-memory implementation for tests.
// The Drizzle implementation is in vendor-bid-drizzle-repository.ts and must behave the same way.
//
// Limitation of migration 0054 that shapes this contract: vendor_bids has a RESTRICTIVE select policy that hides a bid
// until a bid_openings row exists. Consequences:
//   - a submit cannot read back what it wrote (no INSERT ... RETURNING on vendor_bids);
//   - an idempotent replay cannot read the stored bid, so a unique violation is reported as already_submitted;
//   - an unopened bid is never returned by any read, so an opening is validated by the FK in bid_openings.
// Atomic methods receive the domain events and append them only when the state change succeeds (outbox semantics).
import { isBidClosed } from "./vendor-bid-domain.ts";

/**
 * Event topics (ADR-020 §2 `<contexto>.<agregado>.<fato>.v<n>`). The spec's three-segment names were respelled because
 * event_store rejects them (CHECK event_store_type_check). Payloads never carry amount_minor or contact_email (RN-2, PII).
 */
export type VendorEventTopic = "vendor.invitation.issued.v1" | "vendor.bid.submitted.v1" | "vendor.bid.opened.v1";

export type DomainEvent = {
  topic: VendorEventTopic;
  payload: Readonly<Record<string, string>>;
};

/** Tenant reference for one write or read: the coproperty (RLS scope) and the signed-in user (RLS user context). */
export type TenantRef = { copropertyId: string; userId: string };

/** What the public token lookup returns. Contact data and token hash are not selected (RN-1, Ley 1581). */
export type InvitationRecord = {
  id: string;
  copropertyId: string;
  scopeTitle: string;
  closesAt: Date;
  expiresAt: Date;
  usedAt: Date | null;
};

export type NewInvitation = {
  id: string;
  copropertyId: string;
  /** SHA-256 hex of the clear token; the clear token is never persisted (RN-1). */
  tokenHash: string;
  scopeTitle: string;
  /** Ley 1581 personal data: stays inside the repository and admin-only views. */
  contactEmail: string;
  closesAt: Date;
  expiresAt: Date;
  createdBy: string;
  countryCode: string;
};

export type BidRecord = {
  id: string;
  copropertyId: string;
  invitationId: string;
  /** Integer minor units (COP cents). Money is never numeric (CEO rule). */
  amountMinor: number;
  currency: string;
  documentRef: string;
  idempotencyKey: string;
  submittedAt: Date;
  openedAt: Date | null;
  openedByRoleA: string | null;
  openedByRoleB: string | null;
  /** Two distinct people (RN-4, D-3). Internal to the opening record; never echoed in event payloads. */
  openedByUserIdA: string | null;
  openedByUserIdB: string | null;
};

export type NewBid = {
  id: string;
  copropertyId: string;
  invitationId: string;
  amountMinor: number;
  currency: string;
  documentRef: string;
  sealedPayloadRef: string;
  idempotencyKey: string;
  submittedAt: Date;
  countryCode: string;
};

export type SubmitBidOutcome =
  | { kind: "created"; bidId: string; submittedAt: Date }
  /** A bid already exists for this invitation or idempotency key, or the invitation was used. The bid is not readable. */
  | { kind: "already_submitted" }
  /** Unknown, expired or used invitation, checked atomically with the write. */
  | { kind: "invitation_unavailable" }
  /** The bid window closed at closes_at, checked atomically with the write (410 bid_closed). */
  | { kind: "closed" };

export type OpenBidInput = {
  tenant: TenantRef;
  bidId: string;
  openedByRoleA: string;
  openedByRoleB: string;
  openedByUserIdA: string;
  openedByUserIdB: string;
  openedAt: Date;
};

export type OpenBidOutcome =
  | { kind: "opened"; bid: BidRecord }
  | { kind: "already_opened" }
  /** Unknown bid, or a bid of another coproperty (the FK bid_openings -> vendor_bids is same-coproperty). */
  | { kind: "not_found" };

export interface VendorBidRepository {
  /** Public lookup by token hash. Runs with the token hash as the only scope (RLS token_lookup policy). */
  findInvitationByTokenHash(tokenHash: string): Promise<InvitationRecord | null>;

  /** Stores the invitation (hash only) and appends its events in one write. Throws on a token hash collision. */
  createInvitation(invitation: NewInvitation, events: readonly DomainEvent[]): Promise<InvitationRecord>;

  /**
   * Atomically re-checks the invitation under the token hash, marks it used and inserts the bid, then appends the
   * events. Any failure rolls the whole write back. Returns kind "already_submitted" on a unique violation.
   */
  submitBid(
    input: { tokenHash: string; invitationId: string; now: Date; bid: NewBid },
    events: readonly DomainEvent[],
  ): Promise<SubmitBidOutcome>;

  /** Only opened bids of the tenant. Unopened bids are never returned, to anyone (RN-2). */
  listOpenedBids(tenant: TenantRef): Promise<BidRecord[]>;

  /** Records the opening once. The bid's FK makes a missing or foreign bid a `not_found`, with no prior read. */
  openBid(input: OpenBidInput, events: readonly DomainEvent[]): Promise<OpenBidOutcome>;
}

/** Stored invitation as the in-memory double keeps it: includes the hash and contact data, like the table does. */
type StoredInvitation = InvitationRecord & { tokenHash: string; contactEmail: string; createdBy: string; countryCode: string };

const clone = <T>(value: T): T => structuredClone(value);

/**
 * In-memory implementation for tests. Mimics the Postgres rules that affect the contract:
 * the token hash is the lookup key, unopened bids are invisible to every read, and a second bid or opening
 * returns the same outcome as the unique index. Each method is synchronous internally, so it is atomic per call.
 */
export class InMemoryVendorBidRepository implements VendorBidRepository {
  readonly invitations = new Map<string, StoredInvitation>();
  /** Every bid row, opened or not. Tests may inspect it; the port never returns an unopened one. */
  readonly bids = new Map<string, BidRecord>();
  /** Events appended by successful writes, in order. */
  readonly outbox: DomainEvent[] = [];

  async findInvitationByTokenHash(tokenHash: string): Promise<InvitationRecord | null> {
    const found = [...this.invitations.values()].find((item) => item.tokenHash === tokenHash);
    return found ? toPublicInvitation(found) : null;
  }

  async createInvitation(invitation: NewInvitation, events: readonly DomainEvent[]): Promise<InvitationRecord> {
    if ([...this.invitations.values()].some((item) => item.tokenHash === invitation.tokenHash)) {
      throw new Error("unique violation: vendor_invitations.token_hash");
    }
    const stored: StoredInvitation = { ...clone(invitation), usedAt: null };
    this.invitations.set(stored.id, stored);
    this.outbox.push(...events);
    return toPublicInvitation(stored);
  }

  async submitBid(
    input: { tokenHash: string; invitationId: string; now: Date; bid: NewBid },
    events: readonly DomainEvent[],
  ): Promise<SubmitBidOutcome> {
    const invitation = [...this.invitations.values()].find((item) => item.tokenHash === input.tokenHash);
    if (!invitation || invitation.id !== input.invitationId) return { kind: "invitation_unavailable" };
    if (invitation.usedAt !== null) return { kind: "already_submitted" };
    if (invitation.expiresAt.getTime() <= input.now.getTime()) return { kind: "invitation_unavailable" };
    if (isBidClosed(invitation.closesAt, input.now)) return { kind: "closed" };

    // Unique indexes: one bid per invitation and one per (coproperty, idempotency key).
    const duplicate = [...this.bids.values()].some(
      (item) =>
        item.invitationId === input.bid.invitationId ||
        (item.copropertyId === input.bid.copropertyId && item.idempotencyKey === input.bid.idempotencyKey),
    );
    if (duplicate) return { kind: "already_submitted" };

    invitation.usedAt = input.now;
    const record: BidRecord = {
      ...clone(input.bid),
      openedAt: null,
      openedByRoleA: null,
      openedByRoleB: null,
      openedByUserIdA: null,
      openedByUserIdB: null,
    };
    this.bids.set(record.id, record);
    this.outbox.push(...events);
    return { kind: "created", bidId: record.id, submittedAt: record.submittedAt };
  }

  async listOpenedBids(tenant: TenantRef): Promise<BidRecord[]> {
    return [...this.bids.values()]
      .filter((item) => item.copropertyId === tenant.copropertyId && item.openedAt !== null)
      .map((item) => clone(item));
  }

  async openBid(input: OpenBidInput, events: readonly DomainEvent[]): Promise<OpenBidOutcome> {
    const bid = this.bids.get(input.bidId);
    if (!bid || bid.copropertyId !== input.tenant.copropertyId) return { kind: "not_found" };
    if (bid.openedAt !== null) return { kind: "already_opened" };

    bid.openedAt = input.openedAt;
    bid.openedByRoleA = input.openedByRoleA;
    bid.openedByRoleB = input.openedByRoleB;
    bid.openedByUserIdA = input.openedByUserIdA;
    bid.openedByUserIdB = input.openedByUserIdB;
    this.outbox.push(...events);
    return { kind: "opened", bid: clone(bid) };
  }
}

function toPublicInvitation(stored: StoredInvitation): InvitationRecord {
  return {
    id: stored.id,
    copropertyId: stored.copropertyId,
    scopeTitle: stored.scopeTitle,
    closesAt: stored.closesAt,
    expiresAt: stored.expiresAt,
    usedAt: stored.usedAt,
  };
}
