// M43 persistence port for the vendor portal (spec §5-§7). Pure contract plus an in-memory
// implementation for tests. The Drizzle implementation and its migration come after a migration number is allocated.
// Atomic methods receive the domain events and append them only when the state change succeeds (outbox semantics).
import { isBidClosed } from "./vendor-bid-domain.ts";

/** Event topics from spec §7. Payloads never carry amount_cop or contact_email (RN-2, PII). */
export type VendorEventTopic =
  | "vendor_invitation.issued.v1"
  | "vendor_bid.submitted.v1"
  | "vendor_bid.opened.v1";

export type DomainEvent = {
  topic: VendorEventTopic;
  payload: Readonly<Record<string, string>>;
};

export type InvitationRecord = {
  id: string;
  copropertyId: string;
  /** SHA-256 hex of the clear token; the clear token is never persisted (RN-1). */
  tokenHash: string;
  scopeTitle: string;
  /** Ley 1581 personal data: stays inside the repository and admin-only views. */
  contactEmail: string;
  closesAt: Date;
  expiresAt: Date;
  usedAt: Date | null;
};

export type NewInvitation = Omit<InvitationRecord, "usedAt">;

export type BidRecord = {
  id: string;
  copropertyId: string;
  invitationId: string;
  amountCop: number;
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

export type NewBid = Omit<
  BidRecord,
  "openedAt" | "openedByRoleA" | "openedByRoleB" | "openedByUserIdA" | "openedByUserIdB"
>;

export type SubmitBidOutcome =
  | { kind: "created"; bid: BidRecord }
  /** A bid already exists for this invitation; the caller decides between replay and 409. */
  | { kind: "already_submitted"; bid: BidRecord }
  /** Unknown, expired or used invitation, checked atomically with the write. */
  | { kind: "invitation_unavailable" }
  /** The bid window closed at closes_at, checked atomically with the write (410 bid_closed). */
  | { kind: "closed" };

export type OpenBidOutcome =
  | { kind: "opened"; bid: BidRecord }
  | { kind: "already_opened"; bid: BidRecord }
  | { kind: "not_found" };

export interface VendorBidRepository {
  findInvitationByTokenHash(tokenHash: string): Promise<InvitationRecord | null>;

  /** Throws when the token hash already exists (unique index on token_hash). */
  createInvitation(invitation: NewInvitation, events: readonly DomainEvent[]): Promise<InvitationRecord>;

  findBidByInvitationId(invitationId: string): Promise<BidRecord | null>;

  findBidById(bidId: string): Promise<BidRecord | null>;

  /**
   * Atomically marks the invitation used and inserts the bid. Succeeds only when the invitation
   * is still usable at `now` and has no bid (unique bid per invitation).
   */
  submitBid(
    input: { invitationId: string; bid: NewBid; now: Date },
    events: readonly DomainEvent[],
  ): Promise<SubmitBidOutcome>;

  /** Only bids already opened. Unopened bids are never returned, to anyone (RN-2). */
  listOpenedBids(copropertyId: string): Promise<BidRecord[]>;

  /** Records the opening once; a second opening of the same bid returns `already_opened`. */
  openBid(
    input: {
      bidId: string;
      openedByRoleA: string;
      openedByRoleB: string;
      openedByUserIdA: string;
      openedByUserIdB: string;
      openedAt: Date;
    },
    events: readonly DomainEvent[],
  ): Promise<OpenBidOutcome>;
}

const clone = <T>(value: T): T => structuredClone(value);

/** In-memory implementation for tests. Each method is synchronous internally, so it is atomic per call. */
export class InMemoryVendorBidRepository implements VendorBidRepository {
  readonly invitations = new Map<string, InvitationRecord>();
  readonly bids = new Map<string, BidRecord>();
  /** Events appended by successful writes, in order. */
  readonly outbox: DomainEvent[] = [];

  async findInvitationByTokenHash(tokenHash: string): Promise<InvitationRecord | null> {
    const found = [...this.invitations.values()].find((item) => item.tokenHash === tokenHash);
    return found ? clone(found) : null;
  }

  async createInvitation(invitation: NewInvitation, events: readonly DomainEvent[]): Promise<InvitationRecord> {
    if ([...this.invitations.values()].some((item) => item.tokenHash === invitation.tokenHash)) {
      throw new Error("unique violation: vendor_invitations.token_hash");
    }
    const record: InvitationRecord = { ...clone(invitation), usedAt: null };
    this.invitations.set(record.id, record);
    this.outbox.push(...events);
    return clone(record);
  }

  async findBidByInvitationId(invitationId: string): Promise<BidRecord | null> {
    const found = [...this.bids.values()].find((item) => item.invitationId === invitationId);
    return found ? clone(found) : null;
  }

  async findBidById(bidId: string): Promise<BidRecord | null> {
    const found = this.bids.get(bidId);
    return found ? clone(found) : null;
  }

  async submitBid(
    input: { invitationId: string; bid: NewBid; now: Date },
    events: readonly DomainEvent[],
  ): Promise<SubmitBidOutcome> {
    const existing = [...this.bids.values()].find((item) => item.invitationId === input.invitationId);
    if (existing) return { kind: "already_submitted", bid: clone(existing) };

    const invitation = this.invitations.get(input.invitationId);
    if (!invitation || invitation.usedAt !== null || invitation.expiresAt.getTime() <= input.now.getTime()) {
      return { kind: "invitation_unavailable" };
    }
    if (isBidClosed(invitation.closesAt, input.now)) return { kind: "closed" };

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
    return { kind: "created", bid: clone(record) };
  }

  async listOpenedBids(copropertyId: string): Promise<BidRecord[]> {
    return [...this.bids.values()]
      .filter((item) => item.copropertyId === copropertyId && item.openedAt !== null)
      .map((item) => clone(item));
  }

  async openBid(
    input: {
      bidId: string;
      openedByRoleA: string;
      openedByRoleB: string;
      openedByUserIdA: string;
      openedByUserIdB: string;
      openedAt: Date;
    },
    events: readonly DomainEvent[],
  ): Promise<OpenBidOutcome> {
    const bid = this.bids.get(input.bidId);
    if (!bid) return { kind: "not_found" };
    if (bid.openedAt !== null) return { kind: "already_opened", bid: clone(bid) };

    bid.openedAt = input.openedAt;
    bid.openedByRoleA = input.openedByRoleA;
    bid.openedByRoleB = input.openedByRoleB;
    bid.openedByUserIdA = input.openedByUserIdA;
    bid.openedByUserIdB = input.openedByUserIdB;
    this.outbox.push(...events);
    return { kind: "opened", bid: clone(bid) };
  }
}
