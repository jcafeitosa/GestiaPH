// Storage adapter for M16 (RN-5, §8 performance). Bytes never enter the database: the version row keeps a
// tenant-scoped key `<coproperty_id>/<asset_id>/<version_id>` and the adapter maps it to bytes. The filesystem
// adapter is the first implementation; an S3-compatible adapter fits the same interface (M16 D-1,
// [DECIDIDO-CEO 2026-12-10, revogável]: no provider is imposed before the CEO picks one).
import { S3Client } from "bun";
import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { env } from "../../env.ts";

export interface DocumentStorage {
  /** Writes the bytes under `ref`. Atomic: a reader never sees a partial file. */
  put(ref: string, bytes: Uint8Array): Promise<void>;
  /** Returns the bytes, or null when the key does not exist. */
  get(ref: string): Promise<Uint8Array | null>;
  /** Best-effort removal, used to undo a write when the transaction that referenced it rolls back. */
  remove(ref: string): Promise<void>;
}

const KEY_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/;

export function storageKey(copropertyId: string, assetId: string, versionId: string): string {
  const ref = `${copropertyId}/${assetId}/${versionId}`;
  if (!KEY_RE.test(ref)) throw new Error("invalid storage key");
  return ref;
}


export class FilesystemDocumentStorage implements DocumentStorage {
  private readonly root: string;
  constructor(rootDir: string) {
    this.root = resolve(rootDir);
  }

  private path(ref: string): string {
    if (!KEY_RE.test(ref)) throw new Error("invalid storage key");
    const full = resolve(join(this.root, ref));
    // Defense in depth: the key shape already excludes traversal, the prefix check proves it.
    if (!full.startsWith(this.root + sep)) throw new Error("storage key escapes the root");
    return full;
  }

  async put(ref: string, bytes: Uint8Array): Promise<void> {
    const target = this.path(ref);
    await mkdir(dirname(target), { recursive: true, mode: 0o700 });
    const tmp = `${target}.${crypto.randomUUID()}.tmp`;
    await writeFile(tmp, bytes, { mode: 0o600 });
    await rename(tmp, target);
  }

  async get(ref: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(this.path(ref)));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  async remove(ref: string): Promise<void> {
    await rm(this.path(ref), { force: true });
  }
}

/**
 * S3-compatible adapter (SeaweedFS in dev, any S3 provider in production). The key layout is the same tenant-scoped
 * `<coproperty_id>/<asset_id>/<version_id>`. Objects stay encrypted at rest by the backend (compose runs SeaweedFS with
 * -s3.encryptVolumeData); no public ACLs are ever set, reads go through this API only.
 */
export class S3DocumentStorage implements DocumentStorage {
  private readonly client: S3Client;
  constructor(opts: { endpoint: string; bucket: string; accessKeyId: string; secretAccessKey: string; region: string }) {
    this.client = new S3Client({ ...opts });
  }

  private check(ref: string): string {
    if (!KEY_RE.test(ref)) throw new Error("invalid storage key");
    return ref;
  }

  async put(ref: string, bytes: Uint8Array): Promise<void> {
    await this.client.write(this.check(ref), bytes);
  }

  async get(ref: string): Promise<Uint8Array | null> {
    const file = this.client.file(this.check(ref));
    if (!(await file.exists())) return null;
    return new Uint8Array(await file.arrayBuffer());
  }

  async remove(ref: string): Promise<void> {
    await this.client.delete(this.check(ref));
  }
}

let override: DocumentStorage | null = null;
let cached: { key: string; storage: DocumentStorage } | null = null;

/** Test seam: swap the adapter. Passing null restores the configured one. */
export function setDocumentStorage(storage: DocumentStorage | null): void {
  override = storage;
}

/** S3 when DOCUMENT_S3_BUCKET is configured, the filesystem adapter otherwise (dev and tests only). */
export function getDocumentStorage(): DocumentStorage {
  if (override) return override;
  const c = env.DOCUMENTS;
  const key = JSON.stringify([c.DOCUMENT_S3_BUCKET, c.DOCUMENT_S3_ENDPOINT, c.DOCUMENT_STORAGE_DIR]);
  if (cached?.key === key) return cached.storage;
  let storage: DocumentStorage;
  if (c.DOCUMENT_S3_BUCKET) {
    if (!c.DOCUMENT_S3_ENDPOINT || !c.DOCUMENT_S3_ACCESS_KEY || !c.DOCUMENT_S3_SECRET_KEY) {
      throw new Error("DOCUMENT_S3_BUCKET needs DOCUMENT_S3_ENDPOINT, DOCUMENT_S3_ACCESS_KEY and DOCUMENT_S3_SECRET_KEY");
    }
    storage = new S3DocumentStorage({
      endpoint: c.DOCUMENT_S3_ENDPOINT,
      bucket: c.DOCUMENT_S3_BUCKET,
      accessKeyId: c.DOCUMENT_S3_ACCESS_KEY,
      secretAccessKey: c.DOCUMENT_S3_SECRET_KEY,
      region: c.DOCUMENT_S3_REGION,
    });
  } else {
    storage = new FilesystemDocumentStorage(c.DOCUMENT_STORAGE_DIR);
  }
  cached = { key, storage };
  return storage;
}

// ---- signed download URLs ---------------------------------------------------------------------------------------------------

function urlKey(): string {
  return env.DOCUMENTS.DOCUMENT_URL_SECRET ?? `document-url:v1:${env.BETTER_AUTH_SECRET}`;
}

/** The URL signature covers every binding of a grant: grant, coproperty, asset, version, actor and expiry. */
function sign(parts: readonly string[], expiresAt: number): string {
  return createHmac("sha256", urlKey()).update(`${parts.join("\n")}\n${expiresAt}`).digest("hex");
}

export type GrantBinding = { grantId: string; copropertyId: string; assetId: string; versionId: string; actorUserId: string };

function bindingParts(b: GrantBinding): string[] {
  return [b.grantId, b.copropertyId, b.assetId, b.versionId, b.actorUserId];
}

/** Query signature of a single-use download URL. Single use is enforced by the grant row, not by this HMAC. */
export function signGrant(b: GrantBinding, expiresAtSeconds: number): string {
  return sign(bindingParts(b), expiresAtSeconds);
}

export function verifyGrant(b: GrantBinding, expiresAtSeconds: number, signature: string, now = Date.now()): boolean {
  if (!Number.isInteger(expiresAtSeconds) || expiresAtSeconds * 1000 < now) return false;
  const expected = Buffer.from(sign(bindingParts(b), expiresAtSeconds), "hex");
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
