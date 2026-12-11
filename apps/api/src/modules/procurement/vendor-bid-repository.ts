// M43 persistence port for the vendor portal (spec §5-§7). Pure contract plus an in-memory implementation for tests.
// The Drizzle implementation is in vendor-bid-drizzle-repository.ts and must behave the same way.
//
// Limitation of migration 0085 that shapes this contract: vendor_bids has a RESTRICTIVE select policy that hides a bid
// until a bid_openings row exists. Consequences:
//   - a submit cannot read back what it wrote (no INSERT ... RETURNING on vendor_bids);
//   - an idempotent replay cannot read the stored bid, so the conflict is reported without a body;
//   - an unopened bid is never returned by any read, so an opening request is validated by the FK in
//     bid_opening_approvals, and the countersignature by the FK in bid_openings.
// Atomic methods receive the domain events and the audit entry, and write both only when the state change succeeds
// (outbox and audit in the same transaction).
import { isBidClosed, isOpeningAllowed, OPENING_ROLES, VENDOR_COUNTRY_CODE } from "./vendor-bid-domain.ts";

/**
 * Event topics (ADR-020 §2 `<contexto>.<agregado>.<fato>.v<n>`). The spec's three-segment names were respelled because
 * event_store rejects them (CHECK event_store_type_check). Payloads never carry amount_minor or contact_email (RN-2, PII).
 */
export type VendorEventTopic =
  | "vendor.invitation.issued.v1"
  | "vendor.bid.submitted.v1"
  | "vendor.bid.opening_requested.v1"
  | "vendor.bid.opened.v1";

export type DomainEvent = {
  topic: VendorEventTopic;
  payload: Readonly<Record<string, string>>;
};

/** Actions recorded in access_audit_log (migration 0085 extends its action check). */
export type VendorAuditAction =
  | "vendor.invitation.create"
  | "vendor.bid.submit"
  | "vendor.bid.open_request"
  | "vendor.bid.open"
  /** A countersignature refused for any reason other than an unreadable payload. Details: reason, both openers when known. */
  | "vendor.bid.open_refused"
  /** A countersignature refused because the sealed payload did not open. The bid stays sealed (no amount in the row). */
  | "vendor.bid.unseal_failed"
  /** An expired approval replaced by a new request. Details: the bid, reason "expired", both openers known at that point. */
  | "vendor.bid.open_request_cancelled";

/**
 * One audit row, written in the same transaction as the state change. Carries no token, no contact data, no amount and
 * no IP (the IP is PII and the trail does not need it for these actions).
 */
export type VendorAuditEntry = {
  action: VendorAuditAction;
  userId: string;
  copropertyId: string;
  countryCode: string;
  /** access_audit_log.details (object). Ids and reason codes only: never an amount, a reference or a commitment. */
  details?: Record<string, string | number | null>;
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
  /** Ley 1581 personal data: stored, never read back by the app (column grant in 0085). */
  contactEmail: string;
  closesAt: Date;
  expiresAt: Date;
  createdBy: string;
  countryCode: string;
};

/** The values sealed in vendor_bids.sealed_payload_enc. Revealed only at countersignature (RN-2, CISO M3 §2). */
export type RevealedBidPayload = {
  /** Integer minor units (COP cents). Money is never numeric (CEO rule). */
  amountMinor: number;
  currency: string;
  documentRef: string;
};

/**
 * The sealed row as the countersignature reads it through vendor_read_sealed_bid: the ciphertext, its key version, its
 * invitation (the AAD) and closes_at. No amount, no document reference, and no bid_commitment: the app role cannot read the
 * stored commitment (migration 0085), so the countersigner cannot copy it.
 */
export type SealedBidRow = {
  id: string;
  copropertyId: string;
  invitationId: string;
  sealedPayloadEnc: string;
  keyVersion: number;
  closesAt: Date;
};

/** The revealed values of a countersignature, with the commitment that was verified for them. */
export type UnsealedBid = RevealedBidPayload & {
  /** The commitment the application recomputed from the unsealed values (P1a). The repository compares it with the stored one. */
  commitment: string;
};

/** An opened bid: the sealed row plus the values revealed into bid_openings at countersignature. */
export type BidRecord = RevealedBidPayload & {
  id: string;
  copropertyId: string;
  invitationId: string;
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
  /** The sealed payload (vendor-bid-seal.ts). The port never receives the clear amount or document reference. */
  sealedPayloadEnc: string;
  keyVersion: number;
  /** HMAC commitment of the values, computed at submit in the same transaction (vendor-bid-commitment.ts). */
  bidCommitment: string;
  idempotencyKey: string;
  submittedAt: Date;
  countryCode: string;
};

export type SubmitBidOutcome =
  | { kind: "created"; bidId: string; submittedAt: Date }
  /**
   * The invitation was already used (its one bid exists), or the Idempotency-Key was already used on this invitation.
   * Either way the bid is not readable by the vendor.
   */
  | { kind: "already_submitted" }
  /** Unknown, expired or used invitation, checked atomically with the write. */
  | { kind: "invitation_unavailable" }
  /** The bid window closed at closes_at, checked atomically with the write (410 bid_closed). */
  | { kind: "closed" };

/** A pending opening approval, as opener A requested it (D-12). Holds no amount. */
export type OpeningApproval = {
  bidId: string;
  copropertyId: string;
  openerUserId: string;
  openerRole: string;
  idempotencyKey: string;
  requestedAt: Date;
  expiresAt: Date;
};

/** One row of the pending list. The requester's user id stays inside the repository and the use case. */
export type PendingOpening = {
  bidId: string;
  openerRole: string;
  requestedAt: Date;
  expiresAt: Date;
  requestedByUserId: string;
};

export type RequestOpeningInput = {
  /** The requester (opener A) is the tenant user: the approval's user id comes from the session, never from a body. */
  tenant: TenantRef;
  bidId: string;
  openerRole: string;
  idempotencyKey: string;
  requestedAt: Date;
  expiresAt: Date;
};

export type RequestOpeningOutcome =
  | { kind: "requested"; approval: OpeningApproval }
  /** Same requester and same Idempotency-Key while the approval is pending: the stored approval, no new write. */
  | { kind: "replayed"; approval: OpeningApproval }
  /** Another approval for this bid is pending (or the key or the requester differ). */
  | { kind: "already_requested" }
  /** Unknown bid, or a bid of another coproperty (the FK bid_opening_approvals -> vendor_bids is same-coproperty). */
  | { kind: "not_found" }
  | { kind: "already_opened" }
  /** The requester has no membership in the active coproperty with the declared consejo role (verified under FOR SHARE). */
  | { kind: "opener_not_member" };

export type CountersignInput = {
  /** The countersigner (opener B) is the tenant user, from his own session. */
  tenant: TenantRef;
  bidId: string;
  now: Date;
  /**
   * Opens the sealed row inside the countersignature transaction. Throws when the payload fails
   * authentication; the repository then rolls the whole transaction back and the bid stays sealed.
   */
  unseal: (sealed: SealedBidRow) => UnsealedBid;
};

export type CountersignOutcome =
  | { kind: "opened"; bid: BidRecord }
  /**
   * No pending approval for this bid: never requested, already countersigned, or an unknown bid. The sealed bid is not
   * readable, so an unknown bid and a bid never requested give the same answer.
   */
  | { kind: "not_requested" }
  | { kind: "expired" }
  /** Same user as the requester, or no consejo role distinct from the requester's (RN-4, D-3). */
  | { kind: "dual_approval_required" }
  /** The requester does not hold a consejo role in this coproperty (checked under FOR SHARE). */
  | { kind: "opener_not_member" }
  /**
   * The countersigner (the session user) holds no consejo role of this coproperty, so no countersign role can be declared
   * (vendor_open_bid_countersigned.not_consejo, RN-4). A consejo member of another coproperty, or an admin_ph, gets this.
   */
  | { kind: "not_consejo" }
  | { kind: "already_opened" }
  /**
   * [DECIDIDO-CEO 2026-12-10, revogável] closes_at has not passed: the envelope opens only after it. Checked before the
   * sealed payload is opened, and again by the database (trigger and vendor_open_bid_countersigned). The approval stays pending.
   */
  | { kind: "before_close" }
  /**
   * The sealed payload opened but the recomputed commitment differs from the stored one (P1a): the values were changed
   * after submit. The approval stays pending, the bid sealed.
   */
  | { kind: "commitment_mismatch" }
  /** The sealed payload did not open (tampered, moved or unknown key). The approval stays pending, the bid sealed. */
  | { kind: "unseal_failed" };

export interface VendorBidRepository {
  /** Public lookup by token hash. Runs with the token hash as the only scope (RLS token_lookup policy). */
  findInvitationByTokenHash(tokenHash: string): Promise<InvitationRecord | null>;

  /** Stores the invitation (hash only), appends its events and the audit row in one write. Throws on a token hash collision. */
  createInvitation(
    invitation: NewInvitation,
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<InvitationRecord>;

  /**
   * Atomically re-checks the invitation under the token hash, marks it used and inserts the bid, then appends the
   * events and the audit row. Any failure rolls the whole write back.
   */
  submitBid(
    input: { tokenHash: string; invitationId: string; now: Date; bid: NewBid },
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<SubmitBidOutcome>;

  /** Only opened bids of the tenant. Unopened bids are never returned, to anyone (RN-2). */
  listOpenedBids(tenant: TenantRef): Promise<BidRecord[]>;

  /**
   * Step 1 of the opening (D-12). Checks the requester's membership under FOR SHARE, records one pending approval per bid
   * (replacing an expired one), then appends the events and the audit row, all in one transaction.
   */
  requestOpening(
    input: RequestOpeningInput,
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<RequestOpeningOutcome>;

  /**
   * Step 2 of the opening (D-12). In one transaction: takes the pending approval (consuming it), checks it is not expired,
   * checks both openers' memberships under FOR SHARE, checks the two openers with checkBidOpening, records the opening
   * with both user ids (requester from the approval, countersigner from the session), then appends events and audit.
   * A failed check rolls the whole transaction back, so the approval stays pending.
   */
  countersignOpening(
    input: CountersignInput,
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<CountersignOutcome>;

  /** Pending, unexpired approvals of unopened bids, for the tenant. Visible to the consejo roles only (use case). */
  listPendingOpenings(tenant: TenantRef, now: Date): Promise<PendingOpening[]>;
}

/**
 * A stored bid as the in-memory double keeps it: the sealed row plus the stored commitment (the column the app role cannot
 * read) and the opening, when there is one. The double compares the commitment itself, as vendor_open_bid_countersigned does.
 */
export type InMemoryBid = Omit<SealedBidRow, "closesAt"> & {
  bidCommitment: string;
  idempotencyKey: string;
  submittedAt: Date;
  openedAt: Date | null;
  openedByRoleA: string | null;
  openedByRoleB: string | null;
  openedByUserIdA: string | null;
  openedByUserIdB: string | null;
  revealed: RevealedBidPayload | null;
};

/** Stored invitation as the in-memory double keeps it: includes the hash and contact data, like the table does. */
type StoredInvitation = InvitationRecord & { tokenHash: string; contactEmail: string; createdBy: string; countryCode: string };

const clone = <T>(value: T): T => structuredClone(value);

/** Membership key of the in-memory double: one coproperty and one user. */
export function membershipKey(copropertyId: string, userId: string): string {
  return `${copropertyId}:${userId}`;
}

/**
 * In-memory implementation for tests. Mimics the Postgres rules that affect the contract:
 * the token hash is the lookup key, unopened bids are invisible to every read, the invitation is unique, a bid holds at
 * most one pending approval, and a second opening returns the same outcome as the unique index. Each method is
 * synchronous internally, so it is atomic per call (the FOR SHARE lock is implicit in that).
 */
export class InMemoryVendorBidRepository implements VendorBidRepository {
  readonly invitations = new Map<string, StoredInvitation>();
  /** Every bid row, opened or not, sealed as the table holds it. Tests may inspect it; the port never returns an unopened one. */
  readonly bids = new Map<string, InMemoryBid>();
  /** Pending opening approvals by bid id (bid_opening_approvals_bid_unique). */
  readonly approvals = new Map<string, OpeningApproval>();
  /** Memberships by membershipKey(coproperty, user) -> roles. Stands in for memberships under RLS. */
  readonly memberships = new Map<string, readonly string[]>();
  /** Events appended by successful writes, in order. */
  readonly outbox: DomainEvent[] = [];
  /** Audit rows appended by successful writes, in order (access_audit_log stand-in). */
  readonly auditTrail: VendorAuditEntry[] = [];

  grantMembership(copropertyId: string, userId: string, roles: readonly string[]): void {
    this.memberships.set(membershipKey(copropertyId, userId), [...roles]);
  }

  async findInvitationByTokenHash(tokenHash: string): Promise<InvitationRecord | null> {
    const found = [...this.invitations.values()].find((item) => item.tokenHash === tokenHash);
    return found ? toPublicInvitation(found) : null;
  }

  async createInvitation(
    invitation: NewInvitation,
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<InvitationRecord> {
    if ([...this.invitations.values()].some((item) => item.tokenHash === invitation.tokenHash)) {
      throw new Error("unique violation: vendor_invitations.token_hash");
    }
    const stored: StoredInvitation = { ...clone(invitation), usedAt: null };
    this.invitations.set(stored.id, stored);
    this.outbox.push(...events);
    this.auditTrail.push({ ...audit });
    return toPublicInvitation(stored);
  }

  async submitBid(
    input: { tokenHash: string; invitationId: string; now: Date; bid: NewBid },
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<SubmitBidOutcome> {
    const invitation = [...this.invitations.values()].find((item) => item.tokenHash === input.tokenHash);
    if (!invitation || invitation.id !== input.invitationId) return { kind: "invitation_unavailable" };
    if (invitation.usedAt !== null) return { kind: "already_submitted" };
    if (invitation.expiresAt.getTime() <= input.now.getTime()) return { kind: "invitation_unavailable" };
    if (isBidClosed(invitation.closesAt, input.now)) return { kind: "closed" };

    // Unique indexes: one bid per invitation (vendor_bids_invitation_unique), one key per invitation (idempotency).
    const invitationTaken = [...this.bids.values()].some((item) => item.invitationId === input.bid.invitationId);
    if (invitationTaken) return { kind: "already_submitted" };
    const keyTaken = [...this.bids.values()].some(
      (item) => item.invitationId === input.bid.invitationId && item.idempotencyKey === input.bid.idempotencyKey,
    );
    if (keyTaken) return { kind: "already_submitted" };

    invitation.usedAt = input.now;
    const record: InMemoryBid = {
      id: input.bid.id,
      copropertyId: input.bid.copropertyId,
      invitationId: input.bid.invitationId,
      sealedPayloadEnc: input.bid.sealedPayloadEnc,
      keyVersion: input.bid.keyVersion,
      bidCommitment: input.bid.bidCommitment,
      idempotencyKey: input.bid.idempotencyKey,
      submittedAt: input.bid.submittedAt,
      openedAt: null,
      openedByRoleA: null,
      openedByRoleB: null,
      openedByUserIdA: null,
      openedByUserIdB: null,
      revealed: null,
    };
    this.bids.set(record.id, record);
    this.outbox.push(...events);
    this.auditTrail.push({ ...audit });
    return { kind: "created", bidId: record.id, submittedAt: record.submittedAt };
  }

  async listOpenedBids(tenant: TenantRef): Promise<BidRecord[]> {
    return [...this.bids.values()]
      .filter((item) => item.copropertyId === tenant.copropertyId && item.openedAt !== null && item.revealed !== null)
      .map((item) => toBidRecord(item));
  }

  async requestOpening(
    input: RequestOpeningInput,
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<RequestOpeningOutcome> {
    const copropertyId = input.tenant.copropertyId;
    const held = this.memberships.get(membershipKey(copropertyId, input.tenant.userId)) ?? [];
    if (!held.includes(input.openerRole)) return { kind: "opener_not_member" };

    const bid = this.bids.get(input.bidId);
    if (!bid || bid.copropertyId !== copropertyId) return { kind: "not_found" };
    if (bid.openedAt !== null) return { kind: "already_opened" };

    const existing = this.approvals.get(input.bidId);
    if (existing && existing.expiresAt.getTime() > input.requestedAt.getTime()) {
      const sameRequest = existing.openerUserId === input.tenant.userId && existing.idempotencyKey === input.idempotencyKey;
      return sameRequest ? { kind: "replayed", approval: toApproval(existing) } : { kind: "already_requested" };
    }

    const approval = {
      bidId: input.bidId,
      copropertyId,
      openerUserId: input.tenant.userId,
      openerRole: input.openerRole,
      idempotencyKey: input.idempotencyKey,
      requestedAt: input.requestedAt,
      expiresAt: input.expiresAt,
    };
    if (existing) {
      // Replacing an expired approval: one cancellation row, naming the expired opener (a) and the new requester (b).
      this.auditTrail.push({
        action: "vendor.bid.open_request_cancelled",
        userId: input.tenant.userId,
        copropertyId,
        countryCode: VENDOR_COUNTRY_CODE,
        details: {
          bid_id: input.bidId,
          reason: "expired",
          opener_user_id_a: existing.openerUserId,
          opener_role_a: existing.openerRole,
          opener_user_id_b: input.tenant.userId,
          opener_role_b: input.openerRole,
        },
      });
    }
    this.approvals.set(input.bidId, approval); // replaces an expired approval, if any
    this.outbox.push(...events);
    this.auditTrail.push({ ...audit });
    return { kind: "requested", approval: toApproval(approval) };
  }

  async countersignOpening(
    input: CountersignInput,
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
  ): Promise<CountersignOutcome> {
    const parties: OpeningParties = {};
    const outcome = this.countersignCore(input, events, audit, parties);
    // Every refusal is audited with its reason and the openers known so far (as the Drizzle repository does).
    if (outcome.kind !== "opened") {
      this.auditTrail.push(openingRefusalAudit(input.tenant, input.bidId, outcome.kind, parties));
    }
    return outcome;
  }

  private countersignCore(
    input: CountersignInput,
    events: readonly DomainEvent[],
    audit: VendorAuditEntry,
    parties: OpeningParties,
  ): CountersignOutcome {
    const copropertyId = input.tenant.copropertyId;
    const bid = this.bids.get(input.bidId);
    if (bid && bid.copropertyId === copropertyId && bid.openedAt !== null) return { kind: "already_opened" };

    const approval = this.approvals.get(input.bidId);
    if (!approval || !bid || bid.copropertyId !== copropertyId) return { kind: "not_requested" };
    parties.openerUserIdA = approval.openerUserId;
    parties.openerRoleA = approval.openerRole;
    if (approval.expiresAt.getTime() <= input.now.getTime()) return { kind: "expired" };

    const heldA = this.memberships.get(membershipKey(copropertyId, approval.openerUserId)) ?? [];
    const heldB = this.memberships.get(membershipKey(copropertyId, input.tenant.userId)) ?? [];
    const decision = countersignDecision(approval, input.tenant.userId, heldA, heldB);
    if (!decision.ok) {
      if (decision.error === "opener_not_member") return { kind: "opener_not_member" };
      if (decision.error === "not_consejo") return { kind: "not_consejo" };
      return { kind: "dual_approval_required" };
    }
    parties.openerRoleB = decision.roleB;

    const invitation = this.invitations.get(bid.invitationId);
    if (!invitation || !isOpeningAllowed(invitation.closesAt, input.now)) return { kind: "before_close" };

    // Opening before the approval is consumed: a failed unseal leaves the approval pending, as the transaction does.
    let revealed: UnsealedBid;
    try {
      revealed = input.unseal({ ...clone(bid), closesAt: invitation.closesAt });
    } catch {
      return { kind: "unseal_failed" };
    }
    // The database compares the commitment with the stored one (vendor_open_bid_countersigned); the double does the same.
    if (revealed.commitment !== bid.bidCommitment) return { kind: "commitment_mismatch" };

    this.approvals.delete(input.bidId); // consumed by the countersignature
    bid.openedAt = input.now;
    bid.openedByRoleA = approval.openerRole;
    bid.openedByRoleB = decision.roleB;
    bid.openedByUserIdA = approval.openerUserId;
    bid.openedByUserIdB = input.tenant.userId;
    bid.revealed = { amountMinor: revealed.amountMinor, currency: revealed.currency, documentRef: revealed.documentRef };
    this.outbox.push(...events);
    this.auditTrail.push({ ...audit });
    return { kind: "opened", bid: toBidRecord(bid) };
  }

  async listPendingOpenings(tenant: TenantRef, now: Date): Promise<PendingOpening[]> {
    return [...this.approvals.values()]
      .filter((item) => item.copropertyId === tenant.copropertyId && item.expiresAt.getTime() > now.getTime())
      .filter((item) => this.bids.get(item.bidId)?.openedAt == null)
      .map((item) => ({
        bidId: item.bidId,
        openerRole: item.openerRole,
        requestedAt: item.requestedAt,
        expiresAt: item.expiresAt,
        requestedByUserId: item.openerUserId,
      }));
  }
}

/**
 * The countersignature rule shared with the Drizzle repository: B must hold a consejo role of this coproperty, and that
 * role must differ from A's (D-3). B's role is the one of his that differs from A's. If he holds no consejo role here the
 * outcome is not_consejo (403); if he holds only A's role, dual_approval_required (409, same role twice); if A no longer
 * holds his declared role, opener_not_member (403).
 */
/** The openers of a countersignature, as far as they are known when it is refused. */
export type OpeningParties = {
  openerUserIdA?: string | null;
  openerRoleA?: string | null;
  openerRoleB?: string | null;
};

/**
 * The audit row for a refused countersignature (both repositories write it, outside the rolled-back savepoint). It carries
 * the reason and both openers when known; the countersigner (B) is always the session user. An unreadable payload keeps
 * its own action (vendor.bid.unseal_failed); every other refusal is vendor.bid.open_refused.
 */
export function openingRefusalAudit(
  tenant: TenantRef,
  bidId: string,
  reason: string,
  parties: OpeningParties = {},
): VendorAuditEntry {
  return {
    action: reason === "unseal_failed" ? "vendor.bid.unseal_failed" : "vendor.bid.open_refused",
    userId: tenant.userId,
    copropertyId: tenant.copropertyId,
    countryCode: VENDOR_COUNTRY_CODE,
    details: {
      bid_id: bidId,
      reason,
      opener_user_id_a: parties.openerUserIdA ?? null,
      opener_role_a: parties.openerRoleA ?? null,
      opener_user_id_b: tenant.userId,
      opener_role_b: parties.openerRoleB ?? null,
    },
  };
}

export function countersignDecision(
  approval: { openerUserId: string; openerRole: string },
  countersignerUserId: string,
  heldByRequester: readonly string[],
  heldByCountersigner: readonly string[],
): { ok: true; roleB: string } | { ok: false; error: "opener_not_member" | "not_consejo" | "dual_approval_required" } {
  if (!heldByRequester.includes(approval.openerRole)) return { ok: false, error: "opener_not_member" };
  const heldB = OPENING_ROLES.filter((role) => heldByCountersigner.includes(role));
  if (heldB.length === 0) return { ok: false, error: "not_consejo" };
  if (approval.openerUserId === countersignerUserId) return { ok: false, error: "dual_approval_required" };
  const roleB = heldB.find((role) => role !== approval.openerRole);
  if (!roleB) return { ok: false, error: "dual_approval_required" };
  return { ok: true, roleB };
}

/** The opened view of a stored bid. Only called once the bid is opened and revealed. */
function toBidRecord(stored: InMemoryBid): BidRecord {
  if (!stored.revealed || !stored.openedAt) throw new Error("toBidRecord called on a sealed bid");
  return {
    id: stored.id,
    copropertyId: stored.copropertyId,
    invitationId: stored.invitationId,
    amountMinor: stored.revealed.amountMinor,
    currency: stored.revealed.currency,
    documentRef: stored.revealed.documentRef,
    idempotencyKey: stored.idempotencyKey,
    submittedAt: stored.submittedAt,
    openedAt: stored.openedAt,
    openedByRoleA: stored.openedByRoleA!,
    openedByRoleB: stored.openedByRoleB!,
    openedByUserIdA: stored.openedByUserIdA!,
    openedByUserIdB: stored.openedByUserIdB!,
  };
}

function toApproval(stored: OpeningApproval): OpeningApproval {
  return { ...clone(stored) };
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
