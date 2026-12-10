// Visitor document number at rest (CISO review item 2): AES-256-GCM with AAD, blind index, key wrapping. Pure, no DB.
import { createHash } from "node:crypto";
import { describe, expect, test } from "bun:test";
import { env } from "../../env.ts";
import {
  blindIndex,
  DocumentCryptoError,
  DocumentKeyUnavailableError,
  documentAad,
  keyWrapAad,
  masterKey,
  newKey,
  open,
  seal,
} from "./visitor-document-crypto.ts";

const COPROPERTY_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COPROPERTY_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ROW = "vis-0001";
const DOC = "1020304050";

describe("seal and open", () => {
  test("round trip under the same AAD returns the plaintext", () => {
    const key = newKey();
    const aad = documentAad({ copropertyId: COPROPERTY_A, rowId: ROW, column: "document_number" });
    const sealed = seal(key, Buffer.from(DOC, "utf8"), aad);
    expect(open(key, sealed, aad).toString("utf8")).toBe(DOC);
  });

  test("the sealed bytes never contain the plaintext and differ on every seal (random IV)", () => {
    const key = newKey();
    const aad = documentAad({ copropertyId: COPROPERTY_A, rowId: ROW, column: "document_number" });
    const first = seal(key, Buffer.from(DOC, "utf8"), aad);
    const second = seal(key, Buffer.from(DOC, "utf8"), aad);
    expect(first.toString("latin1")).not.toContain(DOC);
    expect(first.equals(second)).toBe(false);
  });

  test("AAD binds the value to its tenant, its row and its column", () => {
    const key = newKey();
    const sealed = seal(key, Buffer.from(DOC, "utf8"), documentAad({ copropertyId: COPROPERTY_A, rowId: ROW, column: "document_number" }));
    const otherTenant = documentAad({ copropertyId: COPROPERTY_B, rowId: ROW, column: "document_number" });
    const otherRow = documentAad({ copropertyId: COPROPERTY_A, rowId: "vis-0002", column: "document_number" });
    const otherColumn = documentAad({ copropertyId: COPROPERTY_A, rowId: ROW, column: "visitor_name" });
    expect(() => open(key, sealed, otherTenant)).toThrow(DocumentCryptoError);
    expect(() => open(key, sealed, otherRow)).toThrow(DocumentCryptoError);
    expect(() => open(key, sealed, otherColumn)).toThrow(DocumentCryptoError);
  });

  test("a changed byte, a wrong key or a truncated envelope does not open", () => {
    const key = newKey();
    const aad = documentAad({ copropertyId: COPROPERTY_A, rowId: ROW, column: "document_number" });
    const sealed = seal(key, Buffer.from(DOC, "utf8"), aad);
    const tampered = Buffer.from(sealed);
    tampered[tampered.length - 1] = (tampered[tampered.length - 1] ?? 0) ^ 0x01;
    expect(() => open(key, tampered, aad)).toThrow(DocumentCryptoError);
    expect(() => open(newKey(), sealed, aad)).toThrow(DocumentCryptoError);
    expect(() => open(key, sealed.subarray(0, 10), aad)).toThrow(DocumentCryptoError);
  });
});

describe("blind index", () => {
  test("is deterministic for one tenant key and differs across tenant keys", () => {
    const keyA = newKey();
    const keyB = newKey();
    expect(blindIndex(keyA, "CC", DOC).equals(blindIndex(keyA, "CC", DOC))).toBe(true);
    expect(blindIndex(keyA, "CC", DOC).equals(blindIndex(keyB, "CC", DOC))).toBe(false);
    expect(blindIndex(keyA, "CC", DOC).length).toBe(32);
  });

  test("does not equal a plain hash of the number (an unkeyed digest is enumerable)", () => {
    const plain = createHash("sha256").update(`CC|${DOC}`).digest();
    expect(blindIndex(newKey(), "CC", DOC).equals(plain)).toBe(false);
  });
});

describe("master key from env", () => {
  test("a missing or malformed master key is a DocumentKeyUnavailableError, never a silent default", () => {
    const saved = process.env.PORTERIA_DOC_MASTER_KEY;
    try {
      delete process.env.PORTERIA_DOC_MASTER_KEY;
      expect(() => masterKey()).toThrow(DocumentKeyUnavailableError);
      process.env.PORTERIA_DOC_MASTER_KEY = Buffer.alloc(16, 1).toString("base64");
      expect(() => masterKey()).toThrow(DocumentKeyUnavailableError);
      process.env.PORTERIA_DOC_MASTER_KEY = Buffer.alloc(32, 1).toString("base64");
      expect(masterKey().length).toBe(32);
      expect(env.PORTERIA_DOC_MASTER_KEY).toBe(Buffer.alloc(32, 1).toString("base64"));
    } finally {
      if (saved === undefined) delete process.env.PORTERIA_DOC_MASTER_KEY;
      else process.env.PORTERIA_DOC_MASTER_KEY = saved;
    }
  });

  test("the wrap AAD binds a wrapped key to its tenant, version and kind", () => {
    const master = newKey();
    const dek = newKey();
    const wrapped = seal(master, dek, keyWrapAad(COPROPERTY_A, 1, "dek"));
    expect(open(master, wrapped, keyWrapAad(COPROPERTY_A, 1, "dek")).equals(dek)).toBe(true);
    expect(() => open(master, wrapped, keyWrapAad(COPROPERTY_B, 1, "dek"))).toThrow(DocumentCryptoError);
    expect(() => open(master, wrapped, keyWrapAad(COPROPERTY_A, 2, "dek"))).toThrow(DocumentCryptoError);
    expect(() => open(master, wrapped, keyWrapAad(COPROPERTY_A, 1, "blind"))).toThrow(DocumentCryptoError);
  });
});
