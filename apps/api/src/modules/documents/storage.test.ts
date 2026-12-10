// M16 storage adapter (RN-5 tenant-scoped keys, §8 short-lived signed download URLs). Filesystem adapter in a tmp dir.
// No database: runs everywhere.
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DOWNLOAD_URL_TTL_SECONDS } from "./rules.ts";
import {
  type GrantBinding,
  FilesystemDocumentStorage,
  getDocumentStorage,
  signGrant,
  storageKey,
  verifyGrant,
} from "./storage.ts";

let root: string;
let parent: string;

beforeAll(async () => {
  parent = await mkdtemp(join(tmpdir(), "gestiaph-m16-storage-"));
  root = join(parent, "documents");
});

afterAll(async () => {
  await rm(parent, { recursive: true, force: true });
});

const CO = crypto.randomUUID();
const ASSET = crypto.randomUUID();
const VERSION = crypto.randomUUID();
const REF = `${CO}/${ASSET}/${VERSION}`;
const BYTES = new TextEncoder().encode("%PDF-1.4 acta de asamblea");

describe("storageKey (RN-5)", () => {
  test("builds <coproperty>/<asset>/<version> from three uuids, coproperty first", () => {
    expect(storageKey(CO, ASSET, VERSION)).toBe(REF);
    expect(REF.split("/")[0]).toBe(CO);
  });

  test("rejects a coproperty id that is not a uuid shape", () => {
    expect(() => storageKey("../../etc", ASSET, VERSION)).toThrow("invalid storage key");
  });

  test("rejects uppercase uuids: keys are lowercase only", () => {
    expect(() => storageKey(CO.toUpperCase(), ASSET, VERSION)).toThrow("invalid storage key");
  });
});

describe("FilesystemDocumentStorage: put, get, remove", () => {
  const storage = () => new FilesystemDocumentStorage(root);

  test("put then get returns the same bytes", async () => {
    await storage().put(REF, BYTES);
    const back = await storage().get(REF);
    expect(back).not.toBeNull();
    expect(Buffer.from(back!).equals(Buffer.from(BYTES))).toBe(true);
  });

  test("the bytes land under root/<coproperty>/<asset>/<version>", async () => {
    const st = await stat(join(root, CO, ASSET, VERSION));
    expect(st.isFile()).toBe(true);
    expect(st.size).toBe(BYTES.byteLength);
  });

  test("put leaves no temporary file behind (atomic rename)", async () => {
    const names = await readdir(dirname(join(root, REF)));
    expect(names.filter((n) => n.endsWith(".tmp"))).toEqual([]);
  });

  test("get of an unknown key returns null, not an error", async () => {
    expect(await storage().get(storageKey(CO, ASSET, crypto.randomUUID()))).toBeNull();
  });

  test("remove deletes the bytes; get afterwards returns null", async () => {
    const ref = storageKey(CO, crypto.randomUUID(), crypto.randomUUID());
    await storage().put(ref, BYTES);
    await storage().remove(ref);
    expect(await storage().get(ref)).toBeNull();
  });

  test("remove of a missing key is a no-op (best-effort undo)", async () => {
    await expect(storage().remove(storageKey(CO, ASSET, crypto.randomUUID()))).resolves.toBeUndefined();
  });

  test("put overwrites the bytes of an existing key", async () => {
    const ref = storageKey(CO, crypto.randomUUID(), crypto.randomUUID());
    await storage().put(ref, new TextEncoder().encode("first"));
    await storage().put(ref, new TextEncoder().encode("second"));
    expect(new TextDecoder().decode((await storage().get(ref))!)).toBe("second");
  });
});

describe("key validation: traversal is rejected before any filesystem access", () => {
  const storage = () => new FilesystemDocumentStorage(root);
  const hostile = [
    `../${ASSET}/${VERSION}`,
    `${CO}/../../${VERSION}`,
    `${CO}/${ASSET}/../${VERSION}`,
    `/etc/passwd`,
    `${CO}/${ASSET}/${VERSION}/extra`,
    `${CO}/${ASSET}/${VERSION}.tmp`,
    `${CO}/${ASSET}/..`,
    "",
  ];

  for (const ref of hostile) {
    test(`put rejects ${JSON.stringify(ref)}`, async () => {
      await expect(storage().put(ref, BYTES)).rejects.toThrow();
    });
    test(`get rejects ${JSON.stringify(ref)}`, async () => {
      await expect(storage().get(ref)).rejects.toThrow();
    });
    test(`remove rejects ${JSON.stringify(ref)}`, async () => {
      await expect(storage().remove(ref)).rejects.toThrow();
    });
  }

  test("a traversal key never reaches a file outside the root, even when the target exists", async () => {
    // Plant a file just outside the root. A traversal read must not return it.
    await Bun.write(join(parent, "secret.txt"), "top secret");
    await expect(storage().get("../secret.txt")).rejects.toThrow();
    expect(await Bun.file(join(parent, "secret.txt")).text()).toBe("top secret");
  });
});

describe("signed download grants (§6 download, §8 short-lived capability, single use enforced by the grant row)", () => {
  const NOW = 1_800_000_000_000; // fixed clock, ms
  const EXPIRES = Math.floor(NOW / 1000) + DOWNLOAD_URL_TTL_SECONDS;
  const binding = (over: Partial<GrantBinding> = {}): GrantBinding => ({
    grantId: crypto.randomUUID(),
    copropertyId: CO,
    assetId: ASSET,
    versionId: VERSION,
    actorUserId: "user_alpha",
    ...over,
  });
  const B = binding();
  const SIG = signGrant(B, EXPIRES);

  test("a freshly signed grant verifies", () => {
    expect(verifyGrant(B, EXPIRES, SIG, NOW)).toBe(true);
  });

  test("the signature is hex sha256 (64 chars)", () => {
    expect(SIG).toMatch(/^[0-9a-f]{64}$/);
  });

  test("expiry is now + ttl (the value the service writes into the URL)", () => {
    expect(EXPIRES).toBe(Math.floor(NOW / 1000) + DOWNLOAD_URL_TTL_SECONDS);
  });

  test("still valid one second before expiry", () => {
    expect(verifyGrant(B, EXPIRES, SIG, EXPIRES * 1000 - 1000)).toBe(true);
  });

  test("expired grant is rejected (T-expired)", () => {
    expect(verifyGrant(B, EXPIRES, SIG, EXPIRES * 1000 + 1)).toBe(false);
  });

  test("a grant for version V does not verify for the wrong version W of the same asset", () => {
    const other = crypto.randomUUID();
    expect(verifyGrant({ ...B, versionId: other }, EXPIRES, SIG, NOW)).toBe(false);
  });

  test("tampered grant id is rejected", () => {
    expect(verifyGrant({ ...B, grantId: crypto.randomUUID() }, EXPIRES, SIG, NOW)).toBe(false);
  });

  test("tampered coproperty is rejected (tenant binding)", () => {
    expect(verifyGrant({ ...B, copropertyId: crypto.randomUUID() }, EXPIRES, SIG, NOW)).toBe(false);
  });

  test("tampered asset is rejected", () => {
    expect(verifyGrant({ ...B, assetId: crypto.randomUUID() }, EXPIRES, SIG, NOW)).toBe(false);
  });

  test("tampered version is rejected", () => {
    expect(verifyGrant({ ...B, versionId: crypto.randomUUID() }, EXPIRES, SIG, NOW)).toBe(false);
  });

  test("tampered actor is rejected", () => {
    expect(verifyGrant({ ...B, actorUserId: "user_beta" }, EXPIRES, SIG, NOW)).toBe(false);
  });

  test("tampered signature (one hex digit flipped) is rejected", () => {
    const flipped = (SIG[0] === "0" ? "1" : "0") + SIG.slice(1);
    expect(verifyGrant(B, EXPIRES, flipped, NOW)).toBe(false);
  });

  test("signature of the wrong length is rejected without throwing", () => {
    expect(verifyGrant(B, EXPIRES, SIG.slice(0, 10), NOW)).toBe(false);
    expect(verifyGrant(B, EXPIRES, "", NOW)).toBe(false);
    expect(verifyGrant(B, EXPIRES, "zz-not-hex", NOW)).toBe(false);
  });

  test("tampered expiry is rejected: extending the TTL invalidates the signature", () => {
    expect(verifyGrant(B, EXPIRES + 3600, SIG, NOW)).toBe(false);
  });

  test("non-integer expiry is rejected", () => {
    expect(verifyGrant(B, NaN, SIG, NOW)).toBe(false);
    expect(verifyGrant(B, 1.5, SIG, NOW)).toBe(false);
  });

  describe("signing secret", () => {
    const original = process.env.DOCUMENT_URL_SECRET;
    afterEach(() => {
      if (original === undefined) delete process.env.DOCUMENT_URL_SECRET;
      else process.env.DOCUMENT_URL_SECRET = original;
    });

    test("a grant signed under one secret does not verify under another", () => {
      process.env.DOCUMENT_URL_SECRET = "secret-one-0123456789-0123456789-abc";
      const sig = signGrant(B, EXPIRES);
      process.env.DOCUMENT_URL_SECRET = "secret-two-0123456789-0123456789-abc";
      expect(verifyGrant(B, EXPIRES, sig, NOW)).toBe(false);
      process.env.DOCUMENT_URL_SECRET = "secret-one-0123456789-0123456789-abc";
      expect(verifyGrant(B, EXPIRES, sig, NOW)).toBe(true);
    });
  });
});

describe("getDocumentStorage default adapter", () => {
  test("the configured adapter round-trips bytes under DOCUMENT_STORAGE_DIR", async () => {
    const dir = join(parent, "configured");
    const originalDir = process.env.DOCUMENT_STORAGE_DIR;
    const originalBucket = process.env.DOCUMENT_S3_BUCKET;
    process.env.DOCUMENT_STORAGE_DIR = dir;
    // This case is about the filesystem default. A DOCUMENT_S3_BUCKET in the environment (S3 runs) would select S3 instead.
    delete process.env.DOCUMENT_S3_BUCKET;
    try {
      const ref = storageKey(CO, ASSET, crypto.randomUUID());
      await getDocumentStorage().put(ref, BYTES);
      expect((await getDocumentStorage().get(ref))!.byteLength).toBe(BYTES.byteLength);
      expect((await stat(join(dir, ref))).isFile()).toBe(true);
    } finally {
      if (originalDir === undefined) delete process.env.DOCUMENT_STORAGE_DIR;
      else process.env.DOCUMENT_STORAGE_DIR = originalDir;
      if (originalBucket === undefined) delete process.env.DOCUMENT_S3_BUCKET;
      else process.env.DOCUMENT_S3_BUCKET = originalBucket;
    }
  });
});
