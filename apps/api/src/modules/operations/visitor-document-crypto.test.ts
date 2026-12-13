// Visitor document number at rest (CISO review item 2): AES-256-GCM with AAD, blind index, key wrapping. Pure, no DB.
import { createHash } from "node:crypto";
import { describe, expect, test } from "bun:test";
import { env } from "../../env.ts";
import {
  blindIndex,
  DocumentCryptoError,
  DocumentKeyUnavailableError,
  documentAad,
  documentKeyId,
  keyWrapAad,
  masterKey,
  newKey,
  newKeyId,
  normalizeDocumentNumber,
  open,
  openDocument,
  seal,
  sealDocument,
} from "./visitor-document-crypto.ts";

const COPROPERTY_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COPROPERTY_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ROW = "vis-0001";
const DOC = "1020304050";
const KEY_ID = "0123456789abcdef";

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
      expect(env.DOC_KEYS.PORTERIA_DOC_MASTER_KEY).toBe(Buffer.alloc(32, 1).toString("base64"));
    } finally {
      if (saved === undefined) delete process.env.PORTERIA_DOC_MASTER_KEY;
      else process.env.PORTERIA_DOC_MASTER_KEY = saved;
    }
  });

  test("the wrap AAD binds a wrapped key to its tenant, version, key id and kind", () => {
    const master = newKey();
    const dek = newKey();
    const wrapped = seal(master, dek, keyWrapAad(COPROPERTY_A, 1, "dek", KEY_ID));
    expect(open(master, wrapped, keyWrapAad(COPROPERTY_A, 1, "dek", KEY_ID)).equals(dek)).toBe(true);
    expect(() => open(master, wrapped, keyWrapAad(COPROPERTY_B, 1, "dek", KEY_ID))).toThrow(DocumentCryptoError);
    expect(() => open(master, wrapped, keyWrapAad(COPROPERTY_A, 2, "dek", KEY_ID))).toThrow(DocumentCryptoError);
    expect(() => open(master, wrapped, keyWrapAad(COPROPERTY_A, 1, "blind", KEY_ID))).toThrow(DocumentCryptoError);
    expect(() => open(master, wrapped, keyWrapAad(COPROPERTY_A, 1, "dek", "0000000000000000"))).toThrow(DocumentCryptoError);
  });
});

describe("document envelope v1 (key id stored in the format)", () => {
  const aad = documentAad({ copropertyId: COPROPERTY_A, rowId: ROW, column: "document_number" });

  test("the envelope names the key id and opens with the same key", () => {
    const key = newKey();
    const sealed = sealDocument(key, KEY_ID, Buffer.from(DOC, "utf8"), aad);
    expect(documentKeyId(sealed)).toBe(KEY_ID);
    expect(openDocument(key, sealed, aad)).toBe(DOC);
  });

  test("a header edited to name another key id does not open (key id is bound as AAD)", () => {
    const key = newKey();
    const sealed = Buffer.from(sealDocument(key, KEY_ID, Buffer.from(DOC, "utf8"), aad));
    sealed.write("ffffffffffffffff", 2, "ascii");
    expect(documentKeyId(sealed)).toBe("ffffffffffffffff");
    expect(() => openDocument(key, sealed, aad)).toThrow(DocumentCryptoError);
  });

  test("an unknown version or a malformed key id is refused before any decryption", () => {
    const key = newKey();
    const sealed = Buffer.from(sealDocument(key, KEY_ID, Buffer.from(DOC, "utf8"), aad));
    const wrongVersion = Buffer.from(sealed);
    wrongVersion[0] = 0x02;
    expect(() => documentKeyId(wrongVersion)).toThrow(DocumentCryptoError);
    expect(() => sealDocument(key, "NOT-HEX", Buffer.from(DOC, "utf8"), aad)).toThrow(DocumentCryptoError);
  });

  test("new key ids are 16 lowercase hex characters and differ", () => {
    const a = newKeyId();
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(newKeyId()).not.toBe(a);
  });
});

describe("document number normalisation (before the blind index and the seal)", () => {
  test("spaces, dots and dashes are removed and letters are uppercased", () => {
    expect(normalizeDocumentNumber(" 1.020-304 050 ")).toBe("1020304050");
    expect(normalizeDocumentNumber("ab-12.c d")).toBe("AB12CD");
  });

  test("two spellings of one document give the same blind index", () => {
    const key = newKey();
    expect(blindIndex(key, "CC", "1.020.304.050").equals(blindIndex(key, "CC", "1020304050"))).toBe(true);
    expect(blindIndex(key, "CC", "x-1 2").equals(blindIndex(key, "CC", "X12"))).toBe(true);
    expect(blindIndex(key, "CC", "1020304050").equals(blindIndex(key, "CC", "1020304051"))).toBe(false);
  });
});
