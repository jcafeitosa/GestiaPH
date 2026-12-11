// M43 domain rules for the vendor portal (pure, no I/O).
// Spec: docs/specs/modulos/M43-portal-proveedor.md (RN-1, RN-2, RN-4, RN-5, D-12).
// [DECIDIDO-CEO 2026-12-10, revogável] D-3: opening needs two distinct consejo roles.
// Opening is countersigned (D-12): opener A requests it, opener B countersigns it in his own session.
// [DECIDIDO-CEO 2026-12-10, revogável] Money is always amount_minor (integer minor units) plus currency. Never numeric.
import { createHash, randomBytes } from "node:crypto";

export const INVITATION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Jurisdiction of the vendor portal (spec M43, "Jurisdição aplicável: CO"). */
export const VENDOR_COUNTRY_CODE = "CO";
/** ISO 4217 code. COP has two minor digits: amount_minor = pesos * 100. */
export const VENDOR_CURRENCY = "COP";

/**
 * Actor written to the access audit trail for sessionless vendor actions (submit). No account can match it: the vendor
 * has no membership and no vendor_accounts row for this id (RN-8).
 */
export const VENDOR_ANONYMOUS_USER = "vendor-portal:anonymous";

/**
 * Largest accepted amount_minor. Bounded by Number.MAX_SAFE_INTEGER because the Drizzle column maps bigint to a JS
 * number; a larger value would lose precision on the way in and out.
 */
export const AMOUNT_MINOR_MAX = Number.MAX_SAFE_INTEGER;

/** amount_minor is a positive safe integer in minor units. Strings, floats and NaN are rejected. */
export function isValidAmountMinor(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= AMOUNT_MINOR_MAX;
}

export const OPENING_ROLES = ["presidente_consejo", "secretario_consejo"] as const;
export type OpeningRole = (typeof OPENING_ROLES)[number];

export function isOpeningRole(value: unknown): value is OpeningRole {
  return typeof value === "string" && (OPENING_ROLES as readonly string[]).includes(value);
}

/** A pending opening approval expires this long after it is requested (D-12). */
export const OPENING_APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

export function openingApprovalExpiry(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + OPENING_APPROVAL_TTL_MS);
}

/**
 * The consejo role opener A requests the opening with. The role named in the request, when given, must be held;
 * otherwise the first consejo role held (presidente, then secretario). Null when the session holds none.
 */
export function requesterRoleFor(heldRoles: readonly string[], requested?: string): OpeningRole | null {
  if (requested !== undefined) {
    return isOpeningRole(requested) && heldRoles.includes(requested) ? requested : null;
  }
  return OPENING_ROLES.find((role) => heldRoles.includes(role)) ?? null;
}

export type InvitationState = {
  expires_at: Date;
  used_at: Date | null;
};

export type InvitationCheck = "ok" | "not_found" | "expired" | "used";

/** Token in clear is returned once, never stored. Only its SHA-256 hash is persisted (RN-1). */
export function issueInvitationToken(now: Date): { token: string; tokenHash: string; expiresAt: Date } {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashInvitationToken(token),
    expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
  };
}

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Expired, used and unknown tokens are reported identically to the caller (404 bid_not_found),
 * so the response never reveals whether a token existed (RN-1).
 */
export function checkInvitation(invitation: InvitationState | null, now: Date): InvitationCheck {
  if (!invitation) return "not_found";
  if (invitation.used_at) return "used";
  if (invitation.expires_at.getTime() <= now.getTime()) return "expired";
  return "ok";
}

/** A bid may be submitted once per invitation (single-use token, unique bid per invitation). */
export function canSubmitBid(invitation: InvitationState | null, now: Date): boolean {
  return checkInvitation(invitation, now) === "ok";
}

export type OpeningDecision =
  | { ok: true }
  | { ok: false; error: "forbidden_role" | "dual_approval_required" };

/**
 * Opening requires two distinct consejo roles AND two distinct people (different user ids), both allowed
 * to open (RN-4, D-3). One user holding both roles cannot open alone. A missing user id cannot prove a
 * second person, so it is treated as not dual-approved.
 */
export function checkBidOpening(roleA: string, roleB: string, userIdA: string, userIdB: string): OpeningDecision {
  const allowed = new Set<string>(OPENING_ROLES);
  if (!allowed.has(roleA) || !allowed.has(roleB)) return { ok: false, error: "forbidden_role" };
  if (roleA === roleB) return { ok: false, error: "dual_approval_required" };
  if (!userIdA || !userIdB || userIdA === userIdB) return { ok: false, error: "dual_approval_required" };
  return { ok: true };
}

/**
 * A bid window closes strictly after closes_at (the instant itself is still open). Used by the atomic
 * submit and by the public GET, so both sides agree on the boundary.
 */
export function isBidClosed(closesAt: Date, now: Date): boolean {
  return now.getTime() > closesAt.getTime();
}

/**
 * [DECIDIDO-CEO 2026-12-10, revogável] Sealed envelopes open only after closes_at: the opening is allowed strictly after
 * the instant. The database enforces the same rule (trigger bid_openings_require_closed_invitation, vendor_open_bid_countersigned).
 */
export function isOpeningAllowed(closesAt: Date, now: Date): boolean {
  return now.getTime() > closesAt.getTime();
}
