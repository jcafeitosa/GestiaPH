// RF-143 / #415: retention of L0 ticket personal data. The window is the Ley 1581 temporality principle applied to
// the L0 desk: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. The coordinator set 90 days after closure
// (jurisdiction_rule sac.retention.L0, CO). Only ids and dates survive the purge; free text and person links do not.

export const SAC_L0_RETENTION_DAYS_DEFAULT = 90;
export const SAC_L0_RETENTION_RULE_KEY = "sac.retention.L0";
/** Placeholder that replaces the free-text subject after the purge (subject is NOT NULL in sac_ticket). */
export const SAC_L0_PURGED_SUBJECT = "[retenido]";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Instant before which a closed L0 ticket's personal data must be purged. */
export function retentionCutoff(now: Date, retentionDays: number): Date {
  if (!Number.isInteger(retentionDays) || retentionDays < 1) {
    throw new RangeError("retentionDays must be a positive integer");
  }
  return new Date(now.getTime() - retentionDays * DAY_MS);
}

/** A ticket is eligible when it is L0, closed, and was closed before the cutoff. Open tickets are never purged. */
export function isEligibleForPurge(
  ticket: { tier: string; status: string; closedAt: Date | null },
  cutoff: Date,
): boolean {
  if (ticket.tier !== "L0") return false;
  if (ticket.status !== "cerrado") return false;
  if (ticket.closedAt === null) return false;
  return ticket.closedAt.getTime() < cutoff.getTime();
}
