// RFC 6238 TOTP helper for the auth suites (RF-099, #371). Better Auth's two-factor plugin uses the
// otplib defaults: SHA-1, 6 digits, 30 s step. The step boundary is the flake this module removes:
// a code generated just before a boundary can be verified just after it, so tests ask for a code
// whose window has a safety margin left in it.
import { createHmac } from "node:crypto";

export const TOTP_STEP_MS = 30_000;

/** RFC 4648 base32 (no padding), as used in otpauth:// URIs. */
export function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of input.replace(/=+$/, "").toUpperCase()) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** TOTP code for the window containing `atMs` (defaults to now). Pure: the caller owns the clock. */
export function totpAt(base32Secret: string, atMs: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(atMs / 1000 / 30)));
  const hmac = createHmac("sha1", base32Decode(base32Secret)).update(counter).digest();
  const offset = (hmac.at(-1) ?? 0) & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, "0");
}

/**
 * Milliseconds to wait from `nowMs` before the TOTP window has at least `marginMs` left in it.
 * Returns 0 when the current window is already safe. A verification round trip (generate here,
 * check on the server) that starts inside the margin can straddle the boundary.
 */
export function msUntilSafeTotpWindow(nowMs: number, marginMs = 5_000): number {
  const remainingInWindow = TOTP_STEP_MS - (nowMs % TOTP_STEP_MS);
  return remainingInWindow < marginMs ? remainingInWindow + 50 : 0;
}

/**
 * A TOTP code guaranteed to be verified inside its own window: waits out the tail of the current
 * window when generating now would leave less than the safety margin for the server-side check.
 */
export async function freshTotpCode(base32Secret: string, marginMs = 5_000): Promise<string> {
  const waitMs = msUntilSafeTotpWindow(Date.now(), marginMs);
  if (waitMs > 0) await Bun.sleep(waitMs);
  return totpAt(base32Secret, Date.now());
}
