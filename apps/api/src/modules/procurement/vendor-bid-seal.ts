// M43 sealed bid payload (CISO review M3 §2: encryption at rest for sensitive values, the same pattern as the RADIUS
// secrets in modules/wifi/nas-crypto.ts). The payload {amount_minor, currency, document_ref} is encrypted in the
// application with AES-256-GCM before the vendor_bids row is written, so the database never holds the amount or the
// document reference in clear (RN-2).
//
// Keys. The master key lives outside the database and outside the repository: VENDOR_BID_SEAL_KEY (32 bytes, base64).
// A per-tenant key is derived with HKDF-SHA256(master, salt = coproperty_id, info = "m43-bid-seal:" + key_version).
// key_version selects the master and the derivation: a rotation adds a new version and keeps the retired masters in
// VENDOR_BID_SEAL_RETIRED_KEYS, so rows sealed with an old version still open. Without VENDOR_BID_SEAL_KEY the loader
// fails closed unless NODE_ENV is development or test, where a fixed development key is used (never in production).
//
// AAD. Every ciphertext is authenticated with coproperty_id, invitation_id, bid_id and the column name. A ciphertext
// copied to another bid, invitation, tenant or column fails authentication (integrity_failed), as does any byte changed.
//
// Format: v1:<iv>:<tag>:<ciphertext>, all base64, the same shape as nas-crypto.ts.
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { DEV_NODE_ENVS } from "../../env.ts";

const GCM_TAG_LENGTH = 16;
const IV_LENGTH = 12;
const KEY_LENGTH = 32;
const FORMAT_VERSION = "v1";
const AAD_PREFIX = "m43-bid-seal";
const DEV_MASTER_LABEL = "gestiaph:m43:bid-seal:development-only:never-in-production";

/** The one column this module seals. It is part of the AAD, so the same bytes cannot be moved into another column. */
export const SEALED_PAYLOAD_COLUMN = "sealed_payload_enc";

/** The values that are encrypted. Nothing else of the bid goes in the sealed payload. */
export type SealedBidPayload = {
  amount_minor: number;
  currency: string;
  document_ref: string;
};

/** Identifies one stored bid. Every field goes into the AAD. */
export type BidSealContext = {
  copropertyId: string;
  invitationId: string;
  bidId: string;
};

export type SealedBid = {
  /** v1:<iv>:<tag>:<ciphertext>. Stored in vendor_bids.sealed_payload_enc. */
  ciphertext: string;
  /** Stored in vendor_bids.key_version. */
  keyVersion: number;
};

/** The master keys by version. `currentVersion` is the one new payloads are sealed with. */
export type BidSealKeyring = {
  readonly currentVersion: number;
  readonly masters: ReadonlyMap<number, Buffer>;
};

export type BidSealFailure =
  | "key_missing"
  | "key_invalid"
  | "unknown_key_version"
  | "integrity_failed"
  | "malformed_payload";

/**
 * Thrown when a sealed payload cannot be opened or the keys are not usable. The message carries the reason only, never
 * the payload, the key or the ciphertext.
 */
export class BidSealError extends Error {
  constructor(readonly reason: BidSealFailure) {
    super(`vendor bid seal: ${reason}`);
    this.name = "BidSealError";
  }
}

/** Environment values the loader reads (passed in, so tests need no process.env). */
export type BidSealEnv = {
  VENDOR_BID_SEAL_KEY?: string;
  VENDOR_BID_SEAL_KEY_VERSION?: string;
  /** Retired masters for rotation, as "<version>:<base64 key>" entries separated by commas. */
  VENDOR_BID_SEAL_RETIRED_KEYS?: string;
};

function parseMasterKey(raw: string): Buffer {
  const key = Buffer.from(raw.trim(), "base64");
  if (key.length !== KEY_LENGTH) throw new BidSealError("key_invalid");
  return key;
}

function parseKeyVersion(raw: string): number {
  if (!/^[1-9]\d{0,5}$/.test(raw.trim())) throw new BidSealError("key_invalid");
  return Number(raw.trim());
}

/** Development master: a fixed value, so local data and tests are reproducible. Only reachable under DEV_NODE_ENVS. */
function developmentMasterKey(): Buffer {
  return createHash("sha256").update(DEV_MASTER_LABEL, "utf8").digest();
}

/**
 * Builds the keyring from the environment. Fails closed: a missing VENDOR_BID_SEAL_KEY throws unless nodeEnv is
 * development or test. A malformed key, version or retired entry always throws.
 */
export function loadBidSealKeyring(source: BidSealEnv, nodeEnv: string): BidSealKeyring {
  const currentVersion = parseKeyVersion(source.VENDOR_BID_SEAL_KEY_VERSION?.trim() || "1");
  const configured = source.VENDOR_BID_SEAL_KEY?.trim();
  let current: Buffer;
  if (configured) {
    current = parseMasterKey(configured);
  } else if (DEV_NODE_ENVS[nodeEnv] === true) {
    current = developmentMasterKey();
  } else {
    throw new BidSealError("key_missing");
  }

  const masters = new Map<number, Buffer>([[currentVersion, current]]);
  for (const entry of (source.VENDOR_BID_SEAL_RETIRED_KEYS ?? "").split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const separator = trimmed.indexOf(":");
    if (separator < 0) throw new BidSealError("key_invalid");
    const version = parseKeyVersion(trimmed.slice(0, separator));
    if (masters.has(version)) throw new BidSealError("key_invalid");
    masters.set(version, parseMasterKey(trimmed.slice(separator + 1)));
  }
  return { currentVersion, masters };
}

function tenantKey(keyring: BidSealKeyring, copropertyId: string, keyVersion: number): Buffer {
  const master = keyring.masters.get(keyVersion);
  if (!master) throw new BidSealError("unknown_key_version");
  const derived = hkdfSync(
    "sha256",
    master,
    Buffer.from(copropertyId, "utf8"),
    Buffer.from(`m43-bid-seal:${keyVersion}`, "utf8"),
    KEY_LENGTH,
  );
  return Buffer.from(derived);
}

function associatedData(context: BidSealContext): Buffer {
  return Buffer.from(
    [AAD_PREFIX, context.copropertyId, context.invitationId, context.bidId, SEALED_PAYLOAD_COLUMN].join("|"),
    "utf8",
  );
}

/** Seals the payload with the keyring's current version. A fresh random IV per call. */
export function sealBidPayload(keyring: BidSealKeyring, context: BidSealContext, payload: SealedBidPayload): SealedBid {
  const keyVersion = keyring.currentVersion;
  const key = tenantKey(keyring, context.copropertyId, keyVersion);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: GCM_TAG_LENGTH });
  cipher.setAAD(associatedData(context));
  // Only the three fields, whatever the caller passes.
  const plain = JSON.stringify({
    amount_minor: payload.amount_minor,
    currency: payload.currency,
    document_ref: payload.document_ref,
  });
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: `${FORMAT_VERSION}:${iv.toString("base64")}:${tag.toString("base64")}:${body.toString("base64")}`,
    keyVersion,
  };
}

/**
 * Opens a sealed payload. Throws BidSealError: malformed (format), unknown_key_version, integrity_failed (tag, AAD or
 * key mismatch, including any tampering) or malformed_payload (the authenticated JSON is not the expected shape).
 */
export function openBidPayload(keyring: BidSealKeyring, context: BidSealContext, sealed: SealedBid): SealedBidPayload {
  const parts = sealed.ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== FORMAT_VERSION) throw new BidSealError("malformed_payload");
  const iv = Buffer.from(parts[1]!, "base64");
  const tag = Buffer.from(parts[2]!, "base64");
  const body = Buffer.from(parts[3]!, "base64");
  if (iv.length !== IV_LENGTH || tag.length !== GCM_TAG_LENGTH || body.length === 0) {
    throw new BidSealError("malformed_payload");
  }
  const key = tenantKey(keyring, context.copropertyId, sealed.keyVersion);
  let plain: string;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: GCM_TAG_LENGTH });
    decipher.setAAD(associatedData(context));
    decipher.setAuthTag(tag);
    plain = Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    throw new BidSealError("integrity_failed");
  }
  return parsePayload(plain);
}

function parsePayload(plain: string): SealedBidPayload {
  let value: unknown;
  try {
    value = JSON.parse(plain);
  } catch {
    throw new BidSealError("malformed_payload");
  }
  if (!value || typeof value !== "object") throw new BidSealError("malformed_payload");
  const record = value as Record<string, unknown>;
  const { amount_minor: amount, currency, document_ref: documentRef } = record;
  if (!Number.isSafeInteger(amount) || (amount as number) <= 0) throw new BidSealError("malformed_payload");
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) throw new BidSealError("malformed_payload");
  if (typeof documentRef !== "string" || documentRef.length === 0 || documentRef.length > 255) {
    throw new BidSealError("malformed_payload");
  }
  return { amount_minor: amount as number, currency, document_ref: documentRef };
}
