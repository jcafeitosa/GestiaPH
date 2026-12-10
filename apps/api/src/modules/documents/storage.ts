// Storage adapter for M16 (RN-5, §8 performance). Bytes never enter the database: the version row keeps a
// tenant-scoped key `<coproperty_id>/<asset_id>/<version_id>` and the adapter maps it to bytes. The filesystem
// adapter is the first implementation; an S3-compatible adapter fits the same interface (M16 D-1,
// [DECIDIDO-CEO 2026-12-10, revogável]: no provider is imposed before the CEO picks one).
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

/** Copropiedad prefix of a key (the first path segment). */
export function keyCoproperty(ref: string): string {
  return ref.split("/")[0] ?? "";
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

let override: DocumentStorage | null = null;

/** Test seam: swap the adapter. Passing null restores the configured one. */
export function setDocumentStorage(storage: DocumentStorage | null): void {
  override = storage;
}

export function getDocumentStorage(): DocumentStorage {
  if (override) return override;
  return new FilesystemDocumentStorage(env.DOCUMENTS.DOCUMENT_STORAGE_DIR);
}

// ---- signed download URLs ---------------------------------------------------------------------------------------------------

function urlKey(): string {
  return env.DOCUMENTS.DOCUMENT_URL_SECRET ?? `document-url:v1:${env.BETTER_AUTH_SECRET}`;
}

function sign(ref: string, expiresAt: number): string {
  return createHmac("sha256", urlKey()).update(`${ref}\n${expiresAt}`).digest("hex");
}

/** Query string of a short-lived download URL for `ref`. The HMAC covers the key and the expiry. */
export function signDownload(ref: string, ttlSeconds: number, now = Date.now()): { expires: number; signature: string } {
  const expires = Math.floor(now / 1000) + ttlSeconds;
  return { expires, signature: sign(ref, expires) };
}

export function verifyDownload(ref: string, expires: number, signature: string, now = Date.now()): boolean {
  if (!Number.isInteger(expires) || expires * 1000 < now) return false;
  const expected = Buffer.from(sign(ref, expires), "hex");
  let given: Buffer;
  try {
    given = Buffer.from(signature, "hex");
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}
