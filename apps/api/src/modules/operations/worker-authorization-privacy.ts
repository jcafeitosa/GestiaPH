// M72 privacy primitives as pure functions: encryption at rest for the document number, list masking and the
// retention decision. No database, no clock reads (callers pass `now`), no logging.
// Source: docs/seguranca/revisao-privacidade-m3-porteria.md (items 1 and 2) and docs/specs/propostas/M72 (RN-9, D-7).
// [RESOLVIDO-PROVISORIO, revisao juridica pendente] every value here is a conservative proposal, not a legal term.

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const DAY_MS = 24 * 60 * 60 * 1000;

export const DOCUMENT_CIPHER = {
  algorithm: "aes-256-gcm",
  keyBytes: 32,
  ivBytes: 12,
  tagBytes: 16,
} as const;

/** Retention after the last access event (exit), in days. Configurable per coproperty within the range. */
export const RETENTION_POLICY = {
  defaultDays: 90,
  minDays: 30,
  maxDays: 180,
} as const;

/** Key ids name master keys (see worker-authorization-keys.ts): lowercase letters and digits, 1 to 16 characters. */
export const KEY_ID_PATTERN = /^[a-z0-9]{1,16}$/;

/** `ciphertext` is the envelope stored in worker.document_enc: "<keyId>:<base64(iv || tag || ciphertext)>". */
export type SealedDocument = { ciphertext: string; keyId: string };
export type TenantKey = { key: Buffer; keyId: string };

/**
 * Additional authenticated data binds the ciphertext to its tenant, row and column: a value copied from another
 * coproperty, row or column fails to open. JSON encoding keeps the fields unambiguous.
 */
export function documentAad(coPropertyId: string, rowId: string, column: string): Buffer {
  return Buffer.from(JSON.stringify(["m72-doc", coPropertyId, rowId, column]), "utf8");
}

/** Encrypts with a fresh random 12-byte IV. Output: base64 of iv || tag || ciphertext. */
export function sealWithKey(key: Buffer, aad: Buffer, plaintext: string): string {
  if (key.length !== DOCUMENT_CIPHER.keyBytes) throw new RangeError("sealWithKey: key must be 32 bytes");
  const iv = randomBytes(DOCUMENT_CIPHER.ivBytes);
  const cipher = createCipheriv(DOCUMENT_CIPHER.algorithm, key, iv, { authTagLength: DOCUMENT_CIPHER.tagBytes });
  cipher.setAAD(aad);
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** Returns the plaintext, or null when the key, AAD, tag or bytes do not match. Never throws, never echoes input. */
export function openWithKey(key: Buffer, aad: Buffer, sealed: string): string | null {
  if (key.length !== DOCUMENT_CIPHER.keyBytes) return null;
  const raw = Buffer.from(sealed, "base64");
  const headerBytes = DOCUMENT_CIPHER.ivBytes + DOCUMENT_CIPHER.tagBytes;
  if (raw.length <= headerBytes) return null;
  const iv = raw.subarray(0, DOCUMENT_CIPHER.ivBytes);
  const tag = raw.subarray(DOCUMENT_CIPHER.ivBytes, headerBytes);
  const body = raw.subarray(headerBytes);
  try {
    const decipher = createDecipheriv(DOCUMENT_CIPHER.algorithm, key, iv, { authTagLength: DOCUMENT_CIPHER.tagBytes });
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Envelope: "<keyId>:<sealed>". Returns the parts, or null when the envelope is not in that shape. */
export function parseEnvelope(envelope: string): { keyId: string; sealed: string } | null {
  const sep = envelope.indexOf(":");
  if (sep < 0) return null;
  const keyId = envelope.slice(0, sep);
  if (!KEY_ID_PATTERN.test(keyId)) return null;
  return { keyId, sealed: envelope.slice(sep + 1) };
}

/**
 * Column-level sealing for the document number. `current` supplies the write key and its key id. `byKeyId` supplies
 * the key a stored envelope names, so during rotation old and new key ids both open. The key id travels inside the
 * envelope: open() never guesses which key to try.
 */
export function createDocumentCipher(keys: {
  current: (coPropertyId: string) => Promise<TenantKey>;
  byKeyId: (coPropertyId: string, keyId: string) => Promise<Buffer | null>;
}) {
  return {
    async seal(coPropertyId: string, rowId: string, column: string, plaintext: string): Promise<SealedDocument> {
      const { key, keyId } = await keys.current(coPropertyId);
      if (!KEY_ID_PATTERN.test(keyId)) throw new RangeError("createDocumentCipher: invalid key id");
      const sealed = sealWithKey(key, documentAad(coPropertyId, rowId, column), plaintext);
      return { ciphertext: `${keyId}:${sealed}`, keyId };
    },
    /** Takes the stored envelope (worker.document_enc). Returns null for an unknown key id or a bad envelope. */
    async open(coPropertyId: string, rowId: string, column: string, envelope: string): Promise<string | null> {
      const parts = parseEnvelope(envelope);
      if (parts === null) return null;
      const key = await keys.byKeyId(coPropertyId, parts.keyId);
      if (key === null) return null;
      return openWithKey(key, documentAad(coPropertyId, rowId, column), parts.sealed);
    },
  };
}

/** Lists show only the last 4 characters. Numbers of 4 characters or fewer are fully hidden. */
export function maskDocumentNumber(number: string): string {
  const compact = number.replace(/\s/g, "");
  if (compact.length <= 4) return "*".repeat(compact.length);
  return "*".repeat(compact.length - 4) + compact.slice(-4);
}

export type RetentionError = "invalid_retention_days" | "invalid_access_time";

/** Accepts an integer number of days in the configured range. Undefined means the default. */
export function resolveRetentionDays(value: unknown): { ok: true; days: number } | { ok: false; code: RetentionError } {
  if (value === undefined) return { ok: true, days: RETENTION_POLICY.defaultDays };
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < RETENTION_POLICY.minDays ||
    value > RETENTION_POLICY.maxDays
  ) {
    return { ok: false, code: "invalid_retention_days" };
  }
  return { ok: true, days: value };
}

export type RetentionInput = {
  /** Time of the last access event of the worker's visits (the last exit). */
  lastAccessEventAt: Date;
  now: Date;
  retentionDays?: unknown;
  /** True while a visit is linked to an open M21 incident: the record is kept until the incident closes. */
  openIncident?: boolean;
};

export type RetentionDecision =
  | { ok: true; due: boolean; reason: "retained_open_incident" | "retention_running" | "retention_elapsed" }
  | { ok: false; code: RetentionError };

/** Decides whether name and document (and the blind index) are due for anonymization. Unit and times stay. */
export function anonymizationDue(input: RetentionInput): RetentionDecision {
  const days = resolveRetentionDays(input.retentionDays);
  if (!days.ok) return days;
  const last = input.lastAccessEventAt.getTime();
  const now = input.now.getTime();
  if (!Number.isFinite(last) || !Number.isFinite(now)) return { ok: false, code: "invalid_access_time" };
  if (input.openIncident === true) return { ok: true, due: false, reason: "retained_open_incident" };
  if (now - last < days.days * DAY_MS) return { ok: true, due: false, reason: "retention_running" };
  return { ok: true, due: true, reason: "retention_elapsed" };
}
