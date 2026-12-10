// Visitor document number at rest (M3, CISO review 2026-12-10 item 2). Pure functions: no database access.
//   - AES-256-GCM, random 96-bit IV per value. Envelope layout: iv(12) | tag(16) | ciphertext.
//   - AAD = coproperty_id | row id | column. A value copied to another tenant, row or column fails to open.
//   - Per-tenant data key (DEK) and blind-index key, both wrapped with the master key (env PORTERIA_DOC_MASTER_KEY).
//   - Blind index = HMAC-SHA256 with the tenant's own key. A plain hash would be enumerable (few digits).
// Marker: [RESOLVIDO-PROVISORIO, revisao juridica pendente].

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { env } from "../../env.ts";

const CIPHER = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;

export const DOCUMENT_COLUMN = "document_number";

/** Storage for the document cannot run: no master key, or a malformed one. Answered as 503, never as a clear value. */
export class DocumentKeyUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentKeyUnavailableError";
  }
}

/** The ciphertext does not open: wrong tenant, row, column, key, or the bytes were changed. */
export class DocumentCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentCryptoError";
  }
}

/** The 32-byte master key from env. Throws DocumentKeyUnavailableError when unset or malformed. */
export function masterKey(): Buffer {
  const raw = env.PORTERIA_DOC_MASTER_KEY;
  if (!raw) throw new DocumentKeyUnavailableError("PORTERIA_DOC_MASTER_KEY is not set");
  const key = Buffer.from(raw, "base64");
  if (key.length !== KEY_BYTES) {
    throw new DocumentKeyUnavailableError("PORTERIA_DOC_MASTER_KEY must be 32 bytes, base64 encoded");
  }
  return key;
}

/** AAD binds a value to its tenant, its row and its column. */
export function documentAad(parts: { copropertyId: string; rowId: string; column: string }): Buffer {
  return Buffer.from(`${parts.copropertyId.toLowerCase()}|${parts.rowId}|${parts.column}`, "utf8");
}

/** Fresh random 32-byte key (DEK or blind-index key). */
export function newKey(): Buffer {
  return randomBytes(KEY_BYTES);
}

export function seal(key: Buffer, plaintext: Buffer, aad: Buffer): Buffer {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(CIPHER, key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(aad);
  const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

export function open(key: Buffer, sealed: Buffer, aad: Buffer): Buffer {
  if (sealed.length < IV_BYTES + TAG_BYTES) throw new DocumentCryptoError("ciphertext too short");
  const iv = sealed.subarray(0, IV_BYTES);
  const tag = sealed.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const body = sealed.subarray(IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv(CIPHER, key, iv, { authTagLength: TAG_BYTES });
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(body), decipher.final()]);
  } catch {
    throw new DocumentCryptoError("authentication failed");
  }
}

/** Blind index for equality checks (duplicates, future lists) without storing the number. Per-tenant key. */
export function blindIndex(blindKey: Buffer, documentType: string, documentNumber: string): Buffer {
  return createHmac("sha256", blindKey).update(`${documentType}|${documentNumber}`, "utf8").digest();
}

/** AAD for a wrapped tenant key. Binds the wrapped bytes to the tenant, the key version and the key kind. */
export function keyWrapAad(copropertyId: string, keyVersion: number, kind: "dek" | "blind"): Buffer {
  return Buffer.from(`key|${copropertyId.toLowerCase()}|${keyVersion}|${kind}`, "utf8");
}
