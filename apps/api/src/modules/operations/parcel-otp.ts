// M4 delivery OTP (RN-3, D-6). The code is generated at notification, stored only as an HMAC with the expiry and an attempt
// counter, and compared in constant time. Pure helpers: the caller passes the secret, the clock and the parcel identity.
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const OTP_POLICY = {
  // [RESOLVIDO-PROVISORIO, revisao juridica pendente] The source does not fix an OTP lifetime. 72 h matches the overdue window (RN-7).
  ttlMs: 72 * 60 * 60 * 1000,
  // [RESOLVIDO-PROVISORIO, revisao juridica pendente] Three wrong codes lock the OTP; the parcel then needs a signature.
  maxAttempts: 3,
} as const;

/** Six-digit code from a CSPRNG. */
export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/**
 * HMAC-SHA256 of the code, bound to the coproperty and parcel so a hash cannot be replayed across parcels. The key is the
 * server secret with a purpose label, so the same secret is not used raw for any other purpose.
 */
export function hashOtp(secret: string, copropertyId: string, parcelId: string, code: string): string {
  return createHmac("sha256", secret).update(`parcel-otp|${copropertyId}|${parcelId}|${code}`).digest("hex");
}

/** Constant-time comparison of two hex digests. Malformed input never matches. */
export function otpMatches(storedHash: string, candidateHash: string): boolean {
  const a = Buffer.from(storedHash, "hex");
  const b = Buffer.from(candidateHash, "hex");
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export function isOtpExpired(expiresAt: Date | null, now: Date): boolean {
  return expiresAt === null || now.getTime() > expiresAt.getTime();
}

export function isOtpLocked(attempts: number): boolean {
  return attempts >= OTP_POLICY.maxAttempts;
}
