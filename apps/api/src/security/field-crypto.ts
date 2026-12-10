// Field-level encryption for personal data at rest (M52: staff document number).
// AES-256-GCM with a random 12-byte IV. Versioned format, every part base64url:
//   v1:<keyId>:<iv>:<tag>:<ciphertext>
// keyId names the key in the keyring (rotation: a new key gets a new keyId; the old key stays in the ring to decrypt).
// AAD (additional authenticated data): the caller binds each payload to its row (for M52: coproperty_id|staff_id|document).
// A payload copied to another row or tenant fails authentication, even under the same key.
// Blind index: HMAC-SHA256 under a key derived (HKDF) from STAFF_PII_INDEX_KEY, an env var of its own. It does not depend
// on the encryption keyring, so rotating the encryption key keeps the index (uniqueness and exact lookup) stable.
// This module never puts the plaintext, the key or the index into an error message.
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { env } from "../env.ts";

export const FIELD_CIPHER_VERSION = "v1";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_ID_RE = /^[a-z0-9][a-z0-9-]{0,15}$/;
const B64URL_RE = /^[A-Za-z0-9_-]*$/;
const INDEX_KEY_INFO = "gestiaph.field-crypto.blind-index-key.v2";
/** keyId of the key read from STAFF_PII_KEY. A rotation adds another keyId to the ring. */
export const STAFF_PII_ACTIVE_KEY_ID = "k1";

export type FieldCryptoReason = "invalid_key" | "invalid_format" | "unknown_key" | "auth_failed";

export class FieldCryptoError extends Error {
  constructor(readonly reason: FieldCryptoReason) {
    super(`field crypto: ${reason}`);
    this.name = "FieldCryptoError";
  }
}

export type FieldKeyring = {
  readonly activeKeyId: string;
  readonly keys: Readonly<Record<string, Buffer>>;
};

/** Builds a keyring and checks every key length and keyId. The active key must be in the ring. */
export function makeKeyring(activeKeyId: string, keys: Record<string, Buffer>): FieldKeyring {
  if (!KEY_ID_RE.test(activeKeyId) || !Object.hasOwn(keys, activeKeyId)) throw new FieldCryptoError("invalid_key");
  for (const [keyId, key] of Object.entries(keys)) {
    if (!KEY_ID_RE.test(keyId) || key.length !== KEY_BYTES) throw new FieldCryptoError("invalid_key");
  }
  return { activeKeyId, keys: { ...keys } };
}

/** The keyring read from STAFF_PII_KEY (env.ts): throws when the key is missing and no dev key is allowed. */
export function staffPiiKeyring(): FieldKeyring {
  return makeKeyring(STAFF_PII_ACTIVE_KEY_ID, { [STAFF_PII_ACTIVE_KEY_ID]: Buffer.from(env.STAFF_PII_KEY, "base64") });
}

/**
 * Encrypts with the active key of the ring. The aad binds the payload to its context: the same aad must be given to
 * decryptField. Each call uses a fresh random IV, so equal values give different outputs.
 */
export function encryptField(plaintext: string, aad: string, keyring: FieldKeyring = staffPiiKeyring()): string {
  const key = keyring.keys[keyring.activeKeyId];
  if (!key) throw new FieldCryptoError("invalid_key");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    FIELD_CIPHER_VERSION,
    keyring.activeKeyId,
    iv.toString("base64url"),
    tag.toString("base64url"),
    body.toString("base64url"),
  ].join(":");
}

/** Decrypts a payload from encryptField with the same aad. Throws FieldCryptoError; the message never contains the plaintext. */
export function decryptField(payload: string, aad: string, keyring: FieldKeyring = staffPiiKeyring()): string {
  const parts = payload.split(":");
  if (parts.length !== 5 || parts[0] !== FIELD_CIPHER_VERSION) throw new FieldCryptoError("invalid_format");
  const [, keyId, ivPart, tagPart, bodyPart] = parts as [string, string, string, string, string];
  if (!KEY_ID_RE.test(keyId)) throw new FieldCryptoError("invalid_format");
  if (![ivPart, tagPart, bodyPart].every((p) => B64URL_RE.test(p))) throw new FieldCryptoError("invalid_format");
  const iv = Buffer.from(ivPart, "base64url");
  const tag = Buffer.from(tagPart, "base64url");
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) throw new FieldCryptoError("invalid_format");
  if (!Object.hasOwn(keyring.keys, keyId)) throw new FieldCryptoError("unknown_key");
  const key = keyring.keys[keyId] as Buffer;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: TAG_BYTES });
    decipher.setAAD(Buffer.from(aad, "utf8"));
    decipher.setAuthTag(tag);
    const body = Buffer.concat([decipher.update(Buffer.from(bodyPart, "base64url")), decipher.final()]);
    return body.toString("utf8");
  } catch {
    // Wrong key, wrong aad (another row or tenant), altered IV, tag, ciphertext or keyId: the same refusal.
    throw new FieldCryptoError("auth_failed");
  }
}

/** The blind-index key: HKDF of STAFF_PII_INDEX_KEY (env.ts). Stable: it does not change when the encryption key rotates. */
export function staffPiiIndexKey(): Buffer {
  const root = Buffer.from(env.STAFF_PII_INDEX_KEY, "base64");
  return Buffer.from(hkdfSync("sha256", root, Buffer.alloc(0), INDEX_KEY_INFO, KEY_BYTES));
}

/** Blind index: HMAC-SHA256 of the value under the index key. The same input gives the same index (unique and exact lookup). */
export function blindIndex(value: string, indexKey: Buffer = staffPiiIndexKey()): string {
  if (indexKey.length !== KEY_BYTES) throw new FieldCryptoError("invalid_key");
  return createHmac("sha256", indexKey).update(value, "utf8").digest("hex");
}

/** Masking: the bullets stand for the hidden part. Values shorter than TAIL_MIN_LENGTH show no tail at all. */
export const MASK_PREFIX = "••••";
export const TAIL_MIN_LENGTH = 8;

/** The last four characters of a value, or null when the value is too short to show a tail safely. */
export function lastFour(value: string): string | null {
  return value.length >= TAIL_MIN_LENGTH ? value.slice(-4) : null;
}

/** Display form, for example ••••1234. Without a tail, only the bullets. */
export function maskTail(last4: string | null): string {
  return last4 === null ? MASK_PREFIX : `${MASK_PREFIX}${last4}`;
}
