// M72 privacy primitives: AES-256-GCM with AAD (tenant, row, column), list masking and retention. Pure, no I/O.
import { describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import {
  anonymizationDue,
  createDocumentCipher,
  documentAad,
  maskDocumentNumber,
  openWithKey,
  resolveRetentionDays,
  sealWithKey,
} from "./worker-authorization-privacy.ts";

const CO_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CO_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ROW = "worker-1";
const COLUMN = "document_enc";
const KEY_A = randomBytes(32);
const KEY_B = randomBytes(32);
const DOC = "1020304050";

describe("AES-256-GCM sealing with AAD (CISO item 2)", () => {
  test("round trip returns the plaintext", () => {
    const sealed = sealWithKey(KEY_A, documentAad(CO_A, ROW, COLUMN), DOC);
    expect(openWithKey(KEY_A, documentAad(CO_A, ROW, COLUMN), sealed)).toBe(DOC);
    expect(sealed).not.toContain(DOC);
  });

  test("a wrong AAD (other column or other row) is rejected", () => {
    const sealed = sealWithKey(KEY_A, documentAad(CO_A, ROW, COLUMN), DOC);
    expect(openWithKey(KEY_A, documentAad(CO_A, ROW, "other_column"), sealed)).toBeNull();
    expect(openWithKey(KEY_A, documentAad(CO_A, "worker-2", COLUMN), sealed)).toBeNull();
  });

  test("a value from another tenant is rejected, even with that tenant's key", () => {
    const sealedB = sealWithKey(KEY_B, documentAad(CO_B, ROW, COLUMN), DOC);
    expect(openWithKey(KEY_A, documentAad(CO_A, ROW, COLUMN), sealedB)).toBeNull();
    expect(openWithKey(KEY_B, documentAad(CO_A, ROW, COLUMN), sealedB)).toBeNull();
  });

  test("a tampered ciphertext is rejected", () => {
    const sealed = sealWithKey(KEY_A, documentAad(CO_A, ROW, COLUMN), DOC);
    const bytes = Buffer.from(sealed, "base64");
    bytes[bytes.length - 1] = (bytes[bytes.length - 1] ?? 0) ^ 0x01;
    expect(openWithKey(KEY_A, documentAad(CO_A, ROW, COLUMN), bytes.toString("base64"))).toBeNull();
    expect(openWithKey(KEY_A, documentAad(CO_A, ROW, COLUMN), "")).toBeNull();
  });

  test("the IV is random per call: the same plaintext seals differently", () => {
    const aad = documentAad(CO_A, ROW, COLUMN);
    const first = sealWithKey(KEY_A, aad, DOC);
    const second = sealWithKey(KEY_A, aad, DOC);
    expect(first).not.toBe(second);
    expect(Buffer.from(first, "base64").subarray(0, 12).equals(Buffer.from(second, "base64").subarray(0, 12))).toBe(false);
  });

  test("a key that is not 32 bytes is refused", () => {
    expect(() => sealWithKey(Buffer.alloc(16), documentAad(CO_A, ROW, COLUMN), DOC)).toThrow(RangeError);
    expect(openWithKey(Buffer.alloc(16), documentAad(CO_A, ROW, COLUMN), "AAAA")).toBeNull();
  });

  test("the envelope names its key id, and the cipher opens by that id", async () => {
    const keys = {
      current: async (co: string) => (co === CO_A ? { key: KEY_A, keyId: "k2" } : { key: KEY_B, keyId: "k1" }),
      byKeyId: async (co: string, id: string) => (co === CO_A && id === "k2" ? KEY_A : null),
    };
    const cipher = createDocumentCipher(keys);
    const sealed = await cipher.seal(CO_A, ROW, COLUMN, DOC);
    expect(sealed.keyId).toBe("k2");
    expect(sealed.ciphertext.startsWith("k2:")).toBe(true);
    expect(await cipher.open(CO_A, ROW, COLUMN, sealed.ciphertext)).toBe(DOC);
    expect(await cipher.open(CO_B, ROW, COLUMN, sealed.ciphertext)).toBeNull();
    expect(await cipher.open(CO_A, ROW, COLUMN, sealed.ciphertext.replace(/^k2:/, "k9:"))).toBeNull();
    expect(await cipher.open(CO_A, ROW, COLUMN, "not-an-envelope")).toBeNull();
    expect(await cipher.open(CO_A, ROW, COLUMN, "K2:" + sealed.ciphertext.slice(3))).toBeNull();
  });
});

describe("list masking (CISO item 1)", () => {
  test("only the last 4 characters are visible", () => {
    expect(maskDocumentNumber("1020304050")).toBe("******4050");
    expect(maskDocumentNumber("AB12CD34")).toBe("****CD34");
  });

  test("numbers of 4 characters or fewer are fully hidden", () => {
    expect(maskDocumentNumber("1234")).toBe("****");
    expect(maskDocumentNumber("12")).toBe("**");
  });
});

describe("retention (RN-9, D-7; [RESOLVIDO-PROVISORIO, revisao juridica pendente])", () => {
  const exit = new Date("2030-06-01T12:00:00Z");
  const day = 24 * 60 * 60 * 1000;

  test("default is 90 days after the last access event", () => {
    expect(resolveRetentionDays(undefined)).toEqual({ ok: true, days: 90 });
    expect(anonymizationDue({ lastAccessEventAt: exit, now: new Date(exit.getTime() + 89 * day) })).toMatchObject({ due: false });
    expect(anonymizationDue({ lastAccessEventAt: exit, now: new Date(exit.getTime() + 90 * day) })).toMatchObject({ due: true, reason: "retention_elapsed" });
  });

  test("the configurable range is 30 to 180 days; outside it is rejected", () => {
    expect(resolveRetentionDays(30)).toEqual({ ok: true, days: 30 });
    expect(resolveRetentionDays(180)).toEqual({ ok: true, days: 180 });
    for (const bad of [29, 181, 90.5, "90", null, Number.NaN]) {
      expect(resolveRetentionDays(bad)).toEqual({ ok: false, code: "invalid_retention_days" });
      expect(anonymizationDue({ lastAccessEventAt: exit, now: exit, retentionDays: bad })).toEqual({
        ok: false,
        code: "invalid_retention_days",
      });
    }
  });

  test("an open M21 incident keeps the record even after the retention period", () => {
    const later = new Date(exit.getTime() + 400 * day);
    expect(anonymizationDue({ lastAccessEventAt: exit, now: later, openIncident: true })).toMatchObject({
      due: false,
      reason: "retained_open_incident",
    });
    expect(anonymizationDue({ lastAccessEventAt: exit, now: later, openIncident: false })).toMatchObject({ due: true });
  });

  test("a custom period is honoured and invalid instants are rejected", () => {
    const now = new Date(exit.getTime() + 30 * day);
    expect(anonymizationDue({ lastAccessEventAt: exit, now, retentionDays: 30 })).toMatchObject({ due: true });
    expect(anonymizationDue({ lastAccessEventAt: new Date("x"), now })).toEqual({ ok: false, code: "invalid_access_time" });
  });
});
