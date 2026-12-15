/**
 * Retention for audit and access logs (G-COMPLIANCE-AUDIT, PA-31).
 *
 * Coordinator decision 2026-12-10, provisionally resolved: access and authentication logs are kept
 * 12 months; security audit records are kept 5 years. Final legal basis is pending review
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] (PA-31 in docs/archive/2026-12/programa/paquete-asesor-pendientes.md).
 */

export const RETENTION_CATEGORIES = [
  "access_auth_log",
  "security_audit",
  "reservation_motivo",
] as const;
export type RetentionCategory = (typeof RETENTION_CATEGORIES)[number];

/** Retention in whole months per category. */
export const RETENTION_MONTHS: Record<RetentionCategory, number> = {
  access_auth_log: 12,
  security_audit: 5 * 12,
  /**
   * reservation_motivo: motive text provided when a reservation is cancelled on behalf of the
   * holder (RN-6, US-5). Law 1581/2012 (Colombia) requires a lawful basis and limits retention
   * to what is necessary for the purpose. Default: 24 months under legitimate interest (audit
   * trail of on-behalf cancellations). May be adjusted per country_code via jurisdiction_rule.
   */
  reservation_motivo: 24,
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

/** Legal basis for personal data processing under Law 1581/2012 (Colombia). */
export const LEGAL_BASIS = [
  "consent",
  "legitimate_interest",
  "legal_obligation",
  "vital_interest",
  "public_task",
  "contract",
] as const;
export type LegalBasis = (typeof LEGAL_BASIS)[number];

/** Default legal basis per retention category. Can be overridden by jurisdiction_rule. */
export const DEFAULT_LEGAL_BASIS: Record<RetentionCategory, LegalBasis> = {
  access_auth_log: "legitimate_interest",
  security_audit: "legal_obligation",
  reservation_motivo: "legitimate_interest",
};
