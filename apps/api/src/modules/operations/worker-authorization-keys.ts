// M72 key material. Master secrets live outside the database; each one has a key id. From a master key derive, per
// coproperty:
//   - the AES-256-GCM data key for the document number (HKDF-SHA256, label = key id), and
//   - the HMAC pepper of the document blind index (always from BLIND_INDEX_KEY_ID, see below).
// Deviation from the CISO wording ("chave por tenant embrulhada por chave mestra"): keys are derived, not stored wrapped,
// so there is no key table to leak.
// Rotation: add a master key under a new id and make it the current one. New writes seal under the current id; each
// stored envelope names its own key id, so old rows keep opening while the old master key stays configured.
// The blind index is NOT rotated here: changing its pepper would require recomputing every lookup key. The pepper
// therefore always derives from BLIND_INDEX_KEY_ID, which must stay configured.
// Without a valid master key the keyring is null and the routes refuse with 503 (fail closed).
import { hkdfSync } from "node:crypto";
import { createDocumentCipher, KEY_ID_PATTERN, type SealedDocument } from "./worker-authorization-privacy.ts";

const MIN_MASTER_LENGTH = 32;
/** Key id of the single master key read from WORKER_DOC_MASTER_KEY (the only one configured today). */
export const DEFAULT_KEY_ID = "v1";
/** Master key whose derived pepper keys the blind index. */
export const BLIND_INDEX_KEY_ID = "v1";

export type WorkerKeyring = {
  pepperFor: (coPropertyId: string) => Promise<string>;
  sealDocument: (coPropertyId: string, rowId: string, column: string, plaintext: string) => Promise<SealedDocument>;
  /** Opens a stored envelope with the key id it names. Null when that key is not configured or the bytes do not match. */
  openDocument: (coPropertyId: string, rowId: string, column: string, envelope: string) => Promise<string | null>;
};

export type WorkerKeyringConfig = {
  /** Key id used for new writes. Must be a key of `masters`. */
  currentKeyId: string;
  /** Master secrets by key id. Keep every id that stored rows still reference. */
  masters: Readonly<Record<string, string>>;
};

const derive = (master: Buffer, label: string, info: string, length: number): Buffer =>
  Buffer.from(hkdfSync("sha256", master, Buffer.from(label, "utf8"), Buffer.from(info, "utf8"), length));

/** Keyring from explicit master keys (rotation). Returns null when the config is incomplete or a secret is too short. */
export function createRotatingWorkerKeyring(config: WorkerKeyringConfig): WorkerKeyring | null {
  if (!KEY_ID_PATTERN.test(config.currentKeyId)) return null;
  const masters = new Map<string, Buffer>();
  for (const [id, secret] of Object.entries(config.masters)) {
    if (!KEY_ID_PATTERN.test(id) || typeof secret !== "string" || secret.length < MIN_MASTER_LENGTH) return null;
    masters.set(id, Buffer.from(secret, "utf8"));
  }
  const current = masters.get(config.currentKeyId);
  const blindIndexMaster = masters.get(BLIND_INDEX_KEY_ID);
  if (current === undefined || blindIndexMaster === undefined) return null;

  const dataKey = (coPropertyId: string, keyId: string): Buffer | null => {
    const master = masters.get(keyId);
    if (master === undefined) return null;
    return derive(master, `m72-doc-data-${keyId}`, `coproperty:${coPropertyId}`, 32);
  };

  const cipher = createDocumentCipher({
    current: async (coPropertyId) => ({
      key: dataKey(coPropertyId, config.currentKeyId) as Buffer,
      keyId: config.currentKeyId,
    }),
    byKeyId: async (coPropertyId, keyId) => dataKey(coPropertyId, keyId),
  });

  return {
    pepperFor: async (coPropertyId) =>
      derive(blindIndexMaster, "m72-doc-blind-index", `coproperty:${coPropertyId}`, 48).toString("hex"),
    sealDocument: (coPropertyId, rowId, column, plaintext) => cipher.seal(coPropertyId, rowId, column, plaintext),
    openDocument: (coPropertyId, rowId, column, envelope) => cipher.open(coPropertyId, rowId, column, envelope),
  };
}

/** Keyring from the single WORKER_DOC_MASTER_KEY, registered as key id "v1". */
export function createWorkerKeyring(masterKey: string | undefined): WorkerKeyring | null {
  if (masterKey === undefined) return null;
  return createRotatingWorkerKeyring({ currentKeyId: DEFAULT_KEY_ID, masters: { [DEFAULT_KEY_ID]: masterKey } });
}
