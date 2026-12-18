/**
 * Single retention policy (RF-027 #314, coordinator decision 2026-12-14).
 *
 * No legal period lives in code. Every category is configured by one row of the `retention_policy`
 * table (legal basis, period, trigger, action, legal hold); `periodMonths: null` means "never purge"
 * and automatic purge is off by default. The final numbers (months/years per category) stay pending
 * the legal opinion: they arrive as policy rows, never as constants here.
 *
 * A purge, when a complete policy enables one, anonymises or crypto-shreds the personal fields and
 * appends a `purge.executed` audit record (M34 RN-6). Rows of transactional tables are never DELETEd.
 */

export const RETENTION_CATEGORIES = ["access_auth_log", "security_audit", "visitor_log", "staff_member"] as const;
export type RetentionCategory = (typeof RETENTION_CATEGORIES)[number];

/** What starts the retention clock for a record of the category. */
export const RETENTION_TRIGGERS = ["record_age", "checkout_age", "manual_review"] as const;
export type RetentionTrigger = (typeof RETENTION_TRIGGERS)[number];

/**
 * What an eligible purge does to the personal fields. `none` is the pending-opinion state for
 * categories whose treatment still needs a design decision (M34 audit chain, M34-7): a policy with
 * action `none` can never purge.
 */
export const RETENTION_ACTIONS = ["anonymize", "crypto_shred", "none"] as const;
export type RetentionAction = (typeof RETENTION_ACTIONS)[number];

/** One row of `retention_policy`. `periodMonths: null` = do not purge (fail-closed). */
export type RetentionPolicy = {
  category: RetentionCategory;
  countryCode: string;
  /** Legal basis reference (opinion/document). Required before any period may purge. */
  legalBasisRef: string | null;
  /** Retention period in whole months. Null means the category is never purged. */
  periodMonths: number | null;
  trigger: RetentionTrigger;
  action: RetentionAction;
  /** A legal hold suspends any purge of the category while it stands. */
  legalHold: boolean;
  /** Automatic purge switch. Off in every default policy. */
  purgeEnabled: boolean;
};

const pending = (p: Pick<RetentionPolicy, "category" | "trigger" | "action">): RetentionPolicy => ({
  ...p,
  countryCode: "CO",
  legalBasisRef: null,
  periodMonths: null,
  legalHold: false,
  purgeEnabled: false,
});

/** Default policy rows seeded by migration 0152. None of them can purge a record. */
export const DEFAULT_RETENTION_POLICIES: readonly RetentionPolicy[] = [
  pending({ category: "access_auth_log", trigger: "record_age", action: "anonymize" }),
  // The M34 chained audit log cannot be anonymised safely until the M34-7 design lands: action stays
  // `none`, so even a future period alone cannot purge it.
  pending({ category: "security_audit", trigger: "record_age", action: "none" }),
  pending({ category: "visitor_log", trigger: "checkout_age", action: "anonymize" }),
  // Staff documents are sealed per row; the treatment when a period is set is crypto-shredding the
  // document envelope (DB executor follow-up, fail-closed until then).
  pending({ category: "staff_member", trigger: "manual_review", action: "crypto_shred" }),
];

/** The default policy for a category in a country, or null when the category is unknown. */
export function defaultRetentionPolicy(countryCode: string, category: RetentionCategory): RetentionPolicy | null {
  const base = DEFAULT_RETENTION_POLICIES.find((p) => p.category === category);
  return base ? { ...base, countryCode } : null;
}

/** Instant after which a record created at `createdAt` expires, or null when the policy sets no period. */
export function retentionExpiresAt(policy: RetentionPolicy, createdAt: Date): Date | null {
  if (policy.periodMonths === null) return null;
  const expires = new Date(createdAt.getTime());
  expires.setUTCMonth(expires.getUTCMonth() + policy.periodMonths);
  return expires;
}

/** True only when the policy sets a period and `now` has reached it. No period, never past retention. */
export function isPastRetention(policy: RetentionPolicy, createdAt: Date, now: Date): boolean {
  const expires = retentionExpiresAt(policy, createdAt);
  return expires !== null && now.getTime() >= expires.getTime();
}

export type PurgeRefusalReason =
  | "no_policy"
  | "no_period"
  | "missing_legal_basis"
  | "no_action"
  | "legal_hold"
  | "purge_disabled"
  | "not_expired";

export type PurgeDecision =
  | { eligible: true; reason: "eligible"; expiresAt: Date }
  | { eligible: false; reason: PurgeRefusalReason };

/**
 * The only path to a purge: a complete policy (period + legal basis + a real action), no legal hold,
 * automatic purge enabled, and the record past its period. Every other combination refuses, closed.
 */
export function purgeDecision(policy: RetentionPolicy | null, createdAt: Date, now: Date): PurgeDecision {
  if (policy === null) return { eligible: false, reason: "no_policy" };
  if (policy.periodMonths === null) return { eligible: false, reason: "no_period" };
  if (policy.legalBasisRef === null || policy.legalBasisRef.trim().length === 0) {
    return { eligible: false, reason: "missing_legal_basis" };
  }
  if (policy.action === "none") return { eligible: false, reason: "no_action" };
  if (policy.legalHold) return { eligible: false, reason: "legal_hold" };
  if (!policy.purgeEnabled) return { eligible: false, reason: "purge_disabled" };
  const expiresAt = retentionExpiresAt(policy, createdAt);
  if (expiresAt === null || now.getTime() < expiresAt.getTime()) return { eligible: false, reason: "not_expired" };
  return { eligible: true, reason: "eligible", expiresAt };
}

/** Auditable descriptor of an executed purge (M34 RN-6): category, count and legal basis, never record content. */
export type PurgeExecutedEvent = {
  type: "purge.executed";
  category: RetentionCategory;
  countryCode: string;
  copropertyId: string;
  action: RetentionAction;
  count: number;
  legalBasisRef: string | null;
  occurredAt: string;
};

export function buildPurgeExecutedEvent(input: {
  policy: RetentionPolicy;
  copropertyId: string;
  count: number;
  executedAt: Date;
}): PurgeExecutedEvent {
  if (!Number.isInteger(input.count) || input.count < 0) {
    throw new Error("purge.executed count must be a non-negative integer");
  }
  return {
    type: "purge.executed",
    category: input.policy.category,
    countryCode: input.policy.countryCode,
    copropertyId: input.copropertyId,
    action: input.policy.action,
    count: input.count,
    legalBasisRef: input.policy.legalBasisRef,
    occurredAt: input.executedAt.toISOString(),
  };
}
