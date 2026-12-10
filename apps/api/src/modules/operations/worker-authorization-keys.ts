// M72 key material. One master secret (WORKER_DOC_MASTER_KEY, outside the database) derives, per coproperty:
//   - the AES-256-GCM data key for the document number (HKDF-SHA256, label per key_version), and
//   - the HMAC pepper of the document blind index.
// Deviation from the CISO wording ("chave por tenant embrulhada por chave mestra"): keys are derived, not stored wrapped,
// so there is no key table to leak. Rotation means a new key_version label; the old one stays derivable for reads.
// Without a valid master key the keyring is null and the routes refuse with 503 (fail closed).
import { hkdfSync } from "node:crypto";
import { createDocumentCipher, type SealedDocument } from "./worker-authorization-privacy.ts";

const MIN_MASTER_LENGTH = 32;
const CURRENT_KEY_VERSION = 1;

export type WorkerKeyring = {
  pepperFor: (coPropertyId: string) => Promise<string>;
  sealDocument: (coPropertyId: string, rowId: string, column: string, plaintext: string) => Promise<SealedDocument>;
};

const derive = (master: Buffer, label: string, info: string, length: number): Buffer =>
  Buffer.from(hkdfSync("sha256", master, Buffer.from(label, "utf8"), Buffer.from(info, "utf8"), length));

export function createWorkerKeyring(masterKey: string | undefined): WorkerKeyring | null {
  if (masterKey === undefined || masterKey.length < MIN_MASTER_LENGTH) return null;
  const master = Buffer.from(masterKey, "utf8");

  const dataKey = (coPropertyId: string, keyVersion: number): Buffer =>
    derive(master, `m72-doc-data-v${keyVersion}`, `coproperty:${coPropertyId}`, 32);

  const cipher = createDocumentCipher({
    current: async (coPropertyId) => ({ key: dataKey(coPropertyId, CURRENT_KEY_VERSION), keyVersion: CURRENT_KEY_VERSION }),
    byVersion: async (coPropertyId, keyVersion) => (keyVersion >= 1 ? dataKey(coPropertyId, keyVersion) : null),
  });

  return {
    pepperFor: async (coPropertyId) => derive(master, "m72-doc-blind-index", `coproperty:${coPropertyId}`, 48).toString("hex"),
    sealDocument: (coPropertyId, rowId, column, plaintext) => cipher.seal(coPropertyId, rowId, column, plaintext),
  };
}
