/**
 * Support session window for platform operators (G-PLATFORM-ADMIN, PLAT-16).
 * A support session grants a time-boxed view of one coproperty. TTL is fixed at 4 hours, the maximum
 * the gate allows; no request can extend it.
 */

export const SUPPORT_SESSION_TTL_MS = 4 * 60 * 60 * 1000;

/** Expiry instant for a support session that starts at `startedAt`. */
export function supportSessionExpiresAt(startedAt: Date): Date {
  return new Date(startedAt.getTime() + SUPPORT_SESSION_TTL_MS);
}

/** True while `now` is strictly before the expiry. */
export function isSupportSessionActive(expiresAt: Date, now: Date): boolean {
  return now.getTime() < expiresAt.getTime();
}
