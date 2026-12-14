/**
 * Retention for audit and access logs (G-COMPLIANCE-AUDIT, PA-31).
 *
 * Coordinator decision 2026-12-10, provisionally resolved: access and authentication logs are kept
 * 12 months; security audit records are kept 5 years. Final legal basis is pending review
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (PA-31 in docs/archive/2026-12/programa/paquete-asesor-pendientes.md).
 * The reservation_motivo category (Q-5/#868, 12 months from the reservation end) follows the same
 * provisional marking: coded policy with external legal review still pending.
 */

export const RETENTION_CATEGORIES = ["access_auth_log", "security_audit", "reservation_motivo"] as const;
export type RetentionCategory = (typeof RETENTION_CATEGORIES)[number];

/** Retention in whole months per category. */
export const RETENTION_MONTHS: Record<RetentionCategory, number> = {
  access_auth_log: 12,
  security_audit: 5 * 12,
  reservation_motivo: 12,
};

/** Instant after which a record of `category` created at `createdAt` may be purged. */
export function retentionExpiresAt(category: RetentionCategory, createdAt: Date): Date {
  const expires = new Date(createdAt.getTime());
  expires.setUTCMonth(expires.getUTCMonth() + RETENTION_MONTHS[category]);
  return expires;
}

/** True when the record has passed its retention period at `now`. */
export function isPastRetention(category: RetentionCategory, createdAt: Date, now: Date): boolean {
  return now.getTime() >= retentionExpiresAt(category, createdAt).getTime();
}
