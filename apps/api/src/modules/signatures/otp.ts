// M36 signature OTP (RN-6, T-6): CSPRNG code, HMAC with a server secret, short TTL and a max attempt count.
// Pure helpers: the caller passes the secret, the clock and the envelope identity. Only the HMAC is stored;
// the code is handed to the delivery port and dropped. It never enters a row, an event payload or a log line.
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const SIGN_OTP_POLICY = {
  // [RESOLVIDO-PROVISORIO, D-5 pendente] The spec fixes a short TTL, not the value. Ten minutes is short enough
  // for a signature challenge and long enough for the signer to read the message.
  ttlSeconds: 10 * 60,
  // Wrong codes lock the OTP; the signer then requests a new one (same rule as the parcel OTP, M4).
  maxAttempts: 5,
} as const;

/** Six-digit code from a CSPRNG. */
export function generateSignOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/**
 * HMAC-SHA256 of the code, bound to the coproperty, envelope and signer so a hash cannot be replayed on
 * another signature. The key is the server secret with a purpose label, never the secret used raw.
 */
export function hashSignOtp(
  secret: string,
  input: { copropertyId: string; envelopeId: string; signerId: string; code: string },
): string {
  return createHmac("sha256", secret)
    .update(`sign-otp|${input.copropertyId}|${input.envelopeId}|${input.signerId}|${input.code}`)
    .digest("hex");
}

const SHA256_HEX = /^[0-9a-f]{64}$/;

/** Constant-time comparison of two SHA-256 hex digests. Malformed input never matches. */
export function signOtpMatches(storedHash: string, candidateHash: string): boolean {
  if (!SHA256_HEX.test(storedHash) || !SHA256_HEX.test(candidateHash)) return false;
  return timingSafeEqual(Buffer.from(storedHash, "hex"), Buffer.from(candidateHash, "hex"));
}
