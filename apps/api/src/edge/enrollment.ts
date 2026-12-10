// Zero-touch enrollment of an edge appliance (ADR-031, M71 §1.2 and P2). Pure logic: code generation, hashing and
// expiry. Persistence and certificate issuance live in the handlers. The pairing code is shown on the appliance and
// typed or scanned by an admin_ph or porteria user in the platform; it is single-use and short-lived.

import { createHash, randomInt } from "node:crypto";

export const PAIRING_CODE_LENGTH = 8;
export const PAIRING_CODE_TTL_MS = 10 * 60 * 1000;
// Crockford base32 without I, L, O, U to avoid misreading on a small screen.
export const PAIRING_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export type PairingCode = { code: string; hash: string; expiresAt: Date };

/** Generates a human-friendly one-time code. `random` is injectable for tests. */
export function generatePairingCode(now: Date, random: (n: number) => number = randomInt): PairingCode {
  let code = "";
  for (let i = 0; i < PAIRING_CODE_LENGTH; i++) {
    code += PAIRING_ALPHABET[random(PAIRING_ALPHABET.length)];
  }
  return { code, hash: hashPairingCode(code), expiresAt: new Date(now.getTime() + PAIRING_CODE_TTL_MS) };
}

/** Stores only a hash of the code. The clear code exists on the appliance and on the screen that shows it. */
export function hashPairingCode(code: string): string {
  return createHash("sha256").update(normalizePairingCode(code), "utf8").digest("hex");
}

/** Accepts spaces and dashes from the user and maps look-alike letters, as the alphabet avoids them. */
export function normalizePairingCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}

export type PairingCheck = { ok: true } | { ok: false; reason: "expired" | "mismatch" | "already_used" };

/** Checks a presented code against the stored row. Single use: a row already paired cannot be paired again. */
export function checkPairing(
  presented: string,
  row: { codeHash: string; expiresAt: Date; pairedAt: Date | null },
  now: Date,
): PairingCheck {
  if (row.pairedAt !== null) return { ok: false, reason: "already_used" };
  if (now.getTime() > row.expiresAt.getTime()) return { ok: false, reason: "expired" };
  if (hashPairingCode(presented) !== row.codeHash) return { ok: false, reason: "mismatch" };
  return { ok: true };
}
