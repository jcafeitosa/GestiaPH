// M43 domain rules for the vendor portal (pure, no I/O).
// Spec: docs/specs/modulos/M43-portal-proveedor.md (RN-1, RN-2, RN-4, RN-5).
// [DECIDIDO-CEO 2026-12-10, revogável] D-3: opening needs two distinct consejo roles.
import { createHash, randomBytes } from "node:crypto";

export const INVITATION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const OPENING_ROLES = ["presidente_consejo", "secretario_consejo"] as const;
export type OpeningRole = (typeof OPENING_ROLES)[number];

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

/** Opening requires two distinct roles from the consejo, both allowed to open (RN-4, D-3). */
export function checkBidOpening(roleA: string, roleB: string): OpeningDecision {
  const allowed = new Set<string>(OPENING_ROLES);
  if (!allowed.has(roleA) || !allowed.has(roleB)) return { ok: false, error: "forbidden_role" };
  if (roleA === roleB) return { ok: false, error: "dual_approval_required" };
  return { ok: true };
}
