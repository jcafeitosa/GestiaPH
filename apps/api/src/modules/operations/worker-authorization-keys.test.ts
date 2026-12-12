// M72 keyring: key ids, rotation (two key ids both open), fail-closed configuration and the blind-index pepper.
import { describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { documentLookupKey } from "./worker-authorization-policy.ts";
import { createRotatingWorkerKeyring, createWorkerKeyring } from "./worker-authorization-keys.ts";

const MASTER_OLD = randomBytes(32).toString("hex");
const MASTER_NEW = randomBytes(32).toString("hex");
const CO_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CO_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ROW = "worker-1";
const COLUMN = "document_enc";
const DOC = "1020304050";

describe("key rotation: two key ids both open", () => {
  test("an envelope sealed under the old key id still opens after the new id becomes current", async () => {
    const before = createRotatingWorkerKeyring({ currentKeyId: "v1", masters: { v1: MASTER_OLD } });
    if (before === null) throw new Error("keyring");
    const sealedOld = await before.sealDocument(CO_A, ROW, COLUMN, DOC);
    expect(sealedOld.keyId).toBe("v1");
    expect(sealedOld.ciphertext.startsWith("v1:")).toBe(true);

    const after = createRotatingWorkerKeyring({ currentKeyId: "v2", masters: { v1: MASTER_OLD, v2: MASTER_NEW } });
    if (after === null) throw new Error("keyring");
    const sealedNew = await after.sealDocument(CO_A, ROW, COLUMN, DOC);
    expect(sealedNew.keyId).toBe("v2");
    expect(sealedNew.ciphertext.startsWith("v2:")).toBe(true);

    expect(await after.openDocument(CO_A, ROW, COLUMN, sealedOld.ciphertext)).toBe(DOC);
    expect(await after.openDocument(CO_A, ROW, COLUMN, sealedNew.ciphertext)).toBe(DOC);
  });

  test("once the old master is removed, envelopes that name it stop opening (fail closed)", async () => {
    const before = createRotatingWorkerKeyring({ currentKeyId: "v1", masters: { v1: MASTER_OLD } });
    if (before === null) throw new Error("keyring");
    const sealedOld = await before.sealDocument(CO_A, ROW, COLUMN, DOC);
    const onlyNew = createRotatingWorkerKeyring({ currentKeyId: "v2", masters: { v1: MASTER_NEW, v2: MASTER_NEW } });
    if (onlyNew === null) throw new Error("keyring");
    expect(await onlyNew.openDocument(CO_A, ROW, COLUMN, sealedOld.ciphertext)).toBeNull();
  });

  test("the key id is inside the envelope: a relabelled id does not open", async () => {
    const ring = createRotatingWorkerKeyring({ currentKeyId: "v2", masters: { v1: MASTER_OLD, v2: MASTER_NEW } });
    if (ring === null) throw new Error("keyring");
    const sealed = await ring.sealDocument(CO_A, ROW, COLUMN, DOC);
    const relabelled = sealed.ciphertext.replace(/^v2:/, "v1:");
    expect(await ring.openDocument(CO_A, ROW, COLUMN, relabelled)).toBeNull();
  });

  test("envelopes stay bound to their coproperty and row", async () => {
    const ring = createRotatingWorkerKeyring({ currentKeyId: "v2", masters: { v1: MASTER_OLD, v2: MASTER_NEW } });
    if (ring === null) throw new Error("keyring");
    const sealed = await ring.sealDocument(CO_A, ROW, COLUMN, DOC);
    expect(await ring.openDocument(CO_B, ROW, COLUMN, sealed.ciphertext)).toBeNull();
    expect(await ring.openDocument(CO_A, "worker-2", COLUMN, sealed.ciphertext)).toBeNull();
  });

  test("the blind-index pepper does not change when a new key id is added", async () => {
    const single = createWorkerKeyring(MASTER_OLD);
    const rotated = createRotatingWorkerKeyring({ currentKeyId: "v2", masters: { v1: MASTER_OLD, v2: MASTER_NEW } });
    if (single === null || rotated === null) throw new Error("keyring");
    expect(await rotated.pepperFor(CO_A)).toBe(await single.pepperFor(CO_A));
    expect(await rotated.pepperFor(CO_A)).not.toBe(await rotated.pepperFor(CO_B));
    const lookup = (pepper: string) =>
      documentLookupKey({ copropertyId: CO_A, documentType: "CC", documentNumber: DOC }, pepper);
    expect(lookup(await rotated.pepperFor(CO_A))).toBe(lookup(await single.pepperFor(CO_A)));
  });
});

describe("keyring configuration fails closed", () => {
  test("no master key, or a short one, gives no keyring", () => {
    expect(createWorkerKeyring(undefined)).toBeNull();
    expect(createWorkerKeyring("short")).toBeNull();
  });

  test("the current key id must be configured, and ids must match the key id pattern", () => {
    expect(createRotatingWorkerKeyring({ currentKeyId: "v3", masters: { v1: MASTER_OLD } })).toBeNull();
    expect(createRotatingWorkerKeyring({ currentKeyId: "V2", masters: { v2: MASTER_NEW, v1: MASTER_OLD } })).toBeNull();
    expect(createRotatingWorkerKeyring({ currentKeyId: "v2", masters: { v2: MASTER_NEW } })).toBeNull();
    expect(createRotatingWorkerKeyring({ currentKeyId: "v1", masters: { v1: MASTER_OLD, "bad-id": MASTER_NEW } })).toBeNull();
  });

  test("the blind-index master (v1) must be configured", () => {
    expect(createRotatingWorkerKeyring({ currentKeyId: "v2", masters: { v2: MASTER_NEW } })).toBeNull();
  });
});
