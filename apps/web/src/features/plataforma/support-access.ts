/**
 * Support-session capabilities per L0 role (B1.2). Mirrors the server gates in
 * apps/api/src/modules/platform/handlers.ts and compliance.ts:
 * start a session and list my active sessions: platform_operator, platform_support;
 * read the full audit log: platform_compliance only, through Cumplimiento — the
 * operator/support who opened a session never reads the audit trail (segregation),
 * and compliance never opens a session. Sales and finance have no access.
 * The server stays the authority; this only decides what the UI shows and enables.
 * A session is read-only impersonation (decision D16: read-only break-glass in the pilot)
 * and append-only: it closes by expiry (fixed 4h TTL), there is no end action.
 */
export type SupportControls = {
  canStartSession: boolean;
  canReadActiveSessions: boolean;
  canReadAuditLog: boolean;
};

const SESSION_ROLES = ["platform_operator", "platform_support"] as const;
const AUDIT_ROLES = ["platform_compliance"] as const;

export function supportControls(roles: readonly string[]): SupportControls {
  const anyOf = (allowed: readonly string[]) => allowed.some((role) => roles.includes(role));
  return {
    canStartSession: anyOf(SESSION_ROLES),
    canReadActiveSessions: anyOf(SESSION_ROLES),
    canReadAuditLog: anyOf(AUDIT_ROLES),
  };
}

export const SUPPORT_REASON_MIN = 10;
export const SUPPORT_REASON_MAX = 500;

/** Same rule the handler and the DB CHECK enforce: trimmed reason, 10 to 500 characters. */
export function isValidSupportReason(reason: string): boolean {
  const length = reason.trim().length;
  return length >= SUPPORT_REASON_MIN && length <= SUPPORT_REASON_MAX;
}

/** Minutes left until expiry; 0 once expired. Display only — the server decides activity. */
export function supportSessionMinutesLeft(expiresAt: string, now: Date): number {
  const ms = new Date(expiresAt).getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.ceil(ms / 60_000);
}

/** GET audit log route (compliance.ts); limit is clamped by the handler to 1..100. */
export function complianceSupportSessionsPath(limit = 50): string {
  return `/v1/platform/compliance/support-sessions?limit=${limit}`;
}
