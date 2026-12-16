// Field-level encryption (M52): round trip, format, AAD binding, tamper and wrong-key refusals, blind index stability
// across encryption-key rotation, masking, and the STAFF_PII_* boot rules. Pure: no database. Keys are explicit keyrings
// and index keys, so no environment is needed for them.
import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { assertStaffPiiKeyFormat } from "../env.ts";
import {
  blindIndex,
  decryptField,
  encryptField,
  FieldCryptoError,
  lastFour,
  makeKeyring,
  maskTail,
  staffPiiKeyring,
} from "./field-crypto.ts";

const keyA = randomBytes(32);
const keyB = randomBytes(32);
const ringA = makeKeyring("k1", { k1: keyA });
const ringB = makeKeyring("k1", { k1: keyB });
const indexKey = randomBytes(32);
const otherIndexKey = randomBytes(32);

/** AAD as the service builds it: coproperty | staff | document. */
const AAD = "11111111-1111-4111-8111-111111111111|22222222-2222-4222-8222-222222222222|document";
const AAD_OTHER_ROW = "11111111-1111-4111-8111-111111111111|33333333-3333-4333-8333-333333333333|document";
const AAD_OTHER_TENANT = "44444444-4444-4444-8444-444444444444|22222222-2222-4222-8222-222222222222|document";

function reason(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    if (err instanceof FieldCryptoError) return err.reason;
    throw err;
  }
  return "no error";
}

/** Replaces one part of a v1 payload (index 0 is the version). */
function withPart(payload: string, index: number, value: string): string {
  const parts = payload.split(":");
  parts[index] = value;
  return parts.join(":");
}

describe("encryptField / decryptField", () => {
  test("round trip returns the original text, including accents", () => {
    for (const value of ["1020304050", "AB1234", "Ñandú-ÁÉÍ"]) {
      expect(decryptField(encryptField(value, AAD, ringA), AAD, ringA)).toBe(value);
    }
  });

  test("format is v1:<keyId>:<iv>:<tag>:<ciphertext>, base64url, with a 12-byte iv and a 16-byte tag", () => {
    const payload = encryptField("1020304050", AAD, ringA);
    const parts = payload.split(":");
    expect(parts).toHaveLength(5);
    expect(parts[0]).toBe("v1");
    expect(parts[1]).toBe("k1");
    for (const part of parts.slice(2)) expect(part).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(Buffer.from(parts[2] ?? "", "base64url")).toHaveLength(12);
    expect(Buffer.from(parts[3] ?? "", "base64url")).toHaveLength(16);
  });

  test("the plaintext does not appear in the payload", () => {
    const payload = encryptField("1020304050", AAD, ringA);
    expect(payload).not.toContain("1020304050");
    expect(payload).not.toContain(Buffer.from("1020304050").toString("base64url"));
  });

  test("a fresh iv makes equal values encrypt to different payloads", () => {
    expect(encryptField("1020304050", AAD, ringA)).not.toBe(encryptField("1020304050", AAD, ringA));
  });

  test("a payload changed in the iv, tag or ciphertext is refused as auth_failed", () => {
    const payload = encryptField("1020304050", AAD, ringA);
    const parts = payload.split(":") as [string, string, string, string, string];
    for (const index of [2, 3, 4]) {
      const flipped = Buffer.from(parts[index]!, "base64url");
      flipped[0] = (flipped[0] ?? 0) ^ 0x01;
      expect(reason(() => decryptField(withPart(payload, index, flipped.toString("base64url")), AAD, ringA))).toBe("auth_failed");
    }
  });

  test("a key other than the one that encrypted is refused as auth_failed", () => {
    expect(reason(() => decryptField(encryptField("1020304050", AAD, ringA), AAD, ringB))).toBe("auth_failed");
  });

  test("AAD: a payload decrypts only with the AAD it was encrypted under (same key)", () => {
    const payload = encryptField("1020304050", AAD, ringA);
    expect(decryptField(payload, AAD, ringA)).toBe("1020304050");
    // Copied to another staff row of the same tenant, or to another tenant: refused as auth_failed.
    expect(reason(() => decryptField(payload, AAD_OTHER_ROW, ringA))).toBe("auth_failed");
    expect(reason(() => decryptField(payload, AAD_OTHER_TENANT, ringA))).toBe("auth_failed");
    expect(reason(() => decryptField(payload, "", ringA))).toBe("auth_failed");
  });

  test("AAD: a ciphertext copied between two rows of two tenants fails verification in the target row", () => {
    const fromTenantA = encryptField("1020304050", AAD, ringA);
    // The target row is (tenant B, staff X). Its own AAD does not match the one the ciphertext was sealed with.
    const targetAad = "44444444-4444-4444-8444-444444444444|55555555-5555-4555-8555-555555555555|document";
    expect(reason(() => decryptField(fromTenantA, targetAad, ringA))).toBe("auth_failed");
  });

  test("a keyId the ring does not hold is refused as unknown_key", () => {
    const payload = withPart(encryptField("1020304050", AAD, ringA), 1, "k9");
    expect(reason(() => decryptField(payload, AAD, ringA))).toBe("unknown_key");
  });

  test("a malformed payload is refused as invalid_format", () => {
    const good = encryptField("1020304050", AAD, ringA);
    expect(reason(() => decryptField(`v2:${good.slice(3)}`, AAD, ringA))).toBe("invalid_format");
    expect(reason(() => decryptField("v1:k1:abc", AAD, ringA))).toBe("invalid_format");
    expect(reason(() => decryptField(withPart(good, 2, "ab+/="), AAD, ringA))).toBe("invalid_format");
    expect(reason(() => decryptField(withPart(good, 2, "AAAA"), AAD, ringA))).toBe("invalid_format");
    expect(reason(() => decryptField(withPart(good, 1, "K1"), AAD, ringA))).toBe("invalid_format");
  });

  test("rotation: a ring with a second key decrypts the old payload and encrypts with the new keyId", () => {
    const old = encryptField("1020304050", AAD, ringA);
    const rotated = makeKeyring("k2", { k1: keyA, k2: keyB });
    expect(decryptField(old, AAD, rotated)).toBe("1020304050");
    const fresh = encryptField("1020304050", AAD, rotated);
    expect(fresh.split(":")[1]).toBe("k2");
    expect(decryptField(fresh, AAD, rotated)).toBe("1020304050");
    expect(reason(() => decryptField(fresh, AAD, ringA))).toBe("unknown_key");
  });
});

describe("makeKeyring", () => {
  test("rejects a key that is not 32 bytes, a bad keyId, or an active keyId missing from the ring", () => {
    expect(reason(() => makeKeyring("k1", { k1: randomBytes(16) }))).toBe("invalid_key");
    expect(reason(() => makeKeyring("K1", { K1: keyA }))).toBe("invalid_key");
    expect(reason(() => makeKeyring("k2", { k1: keyA }))).toBe("invalid_key");
  });
});

describe("blindIndex", () => {
  test("the same value under the same index key gives the same index; a different value or key does not", () => {
    expect(blindIndex("CC|1020304050", indexKey)).toBe(blindIndex("CC|1020304050", indexKey));
    expect(blindIndex("CC|1020304050", indexKey)).not.toBe(blindIndex("CC|1020304051", indexKey));
    expect(blindIndex("CC|1020304050", indexKey)).not.toBe(blindIndex("CC|1020304050", otherIndexKey));
  });

  test("is 64 lowercase hex characters and does not contain the value", () => {
    const index = blindIndex("CC|1020304050", indexKey);
    expect(index).toMatch(/^[0-9a-f]{64}$/);
    expect(index).not.toContain("1020304050");
  });

  test("the index key is not the encryption key: the index is not an encryption of the same value", () => {
    const index = blindIndex("CC|1020304050", indexKey);
    expect(index).not.toBe(encryptField("CC|1020304050", AAD, ringA));
  });

  test("rotation: the index does not depend on the encryption keyring, so it stays the same after a key rotation", () => {
    // The index takes its key from STAFF_PII_INDEX_KEY only. Rotating the encryption key changes neither input.
    const before = blindIndex("00000000-0000-4000-8000-000000000001|CC|1020304050", indexKey);
    const oldPayload = encryptField("1020304050", AAD, ringA);
    const rotated = makeKeyring("k2", { k1: keyA, k2: keyB });
    const after = blindIndex("00000000-0000-4000-8000-000000000001|CC|1020304050", indexKey);
    expect(after).toBe(before);
    expect(decryptField(oldPayload, AAD, rotated)).toBe("1020304050");
    const freshPayload = encryptField("1020304050", AAD, rotated);
    expect(freshPayload.split(":")[1]).toBe("k2");
    expect(decryptField(freshPayload, AAD, rotated)).toBe("1020304050");
  });
});

describe("masking", () => {
  test("shows the last four characters of a long enough value", () => {
    expect(lastFour("1020304050")).toBe("4050");
    expect(maskTail(lastFour("1020304050"))).toBe("••••4050");
  });

  test("a short value shows no tail, so it cannot be read back from the mask", () => {
    expect(lastFour("123456")).toBeNull();
    expect(maskTail(lastFour("123456"))).toBe("••••");
    expect(maskTail(null)).toBe("••••");
  });
});

describe("STAFF_PII_KEY format and boot rules", () => {
  test("accepts exactly 32 bytes in standard base64", () => {
    expect(() => assertStaffPiiKeyFormat(randomBytes(32).toString("base64"))).not.toThrow();
    expect(() => assertStaffPiiKeyFormat(randomBytes(32).toString("base64"), "STAFF_PII_INDEX_KEY")).not.toThrow();
  });

  test("refuses a wrong length, a non-base64 value, and an unpadded value; never echoes the value", () => {
    const short = randomBytes(16).toString("base64");
    for (const value of [short, "not base64 !!", randomBytes(32).toString("base64url")]) {
      let message = "";
      try {
        assertStaffPiiKeyFormat(value);
      } catch (err) {
        message = (err as Error).message;
      }
      expect(message).toContain("STAFF_PII_KEY must be 32 bytes");
      expect(message).not.toContain(value);
    }
  });

  test("under bun test (NODE_ENV=test) the default keyring and index key are the fixed dev keys, 32 bytes each", () => {
    const ring = staffPiiKeyring();
    expect(ring.keys.k1).toHaveLength(32);
    expect(decryptField(encryptField("1020304050", AAD), AAD, ring)).toBe("1020304050");
  });

  /** Runs env.ts in a child process with exactly these variables, and touches one key. */
  async function touchKey(vars: Record<string, string>, key: "STAFF_PII_KEY" | "STAFF_PII_INDEX_KEY") {
    const envPath = fileURLToPath(new URL("../env.ts", import.meta.url));
    const proc = Bun.spawn([process.execPath, "-e", `import { env } from ${JSON.stringify(envPath)}; env.${key};`], {
      env: { PATH: process.env.PATH ?? "", ...vars },
      stdout: "pipe",
      stderr: "pipe",
    });
    const stderr = await new Response(proc.stderr).text();
    return { code: await proc.exited, stderr };
  }

  const validKey = randomBytes(32).toString("base64");
  const validIndexKey = randomBytes(32).toString("base64");

  test("development without a key and without the flag fails with a clear message that names the flag", async () => {
    const res = await touchKey({ APP_ENV: "development" }, "STAFF_PII_KEY");
    expect(res.code).not.toBe(0);
    expect(res.stderr).toContain("STAFF_PII_KEY is required");
    expect(res.stderr).toContain("STAFF_PII_ALLOW_DEV_KEY=1");
  });

  test("development with STAFF_PII_ALLOW_DEV_KEY=1 uses the dev key (explicit opt-in)", async () => {
    const res = await touchKey({ APP_ENV: "development", STAFF_PII_ALLOW_DEV_KEY: "1" }, "STAFF_PII_KEY");
    expect(res.code).toBe(0);
    const index = await touchKey({ APP_ENV: "development", STAFF_PII_ALLOW_DEV_KEY: "1" }, "STAFF_PII_INDEX_KEY");
    expect(index.code).toBe(0);
  });

  test("the flag accepts only 1 or 0", async () => {
    const res = await touchKey({ APP_ENV: "development", STAFF_PII_ALLOW_DEV_KEY: "true" }, "STAFF_PII_KEY");
    expect(res.code).not.toBe(0);
    expect(res.stderr).toContain("STAFF_PII_ALLOW_DEV_KEY must be 1 or 0");
  });

  test("production refuses the dev flag at load, and refuses a missing key without echoing anything", async () => {
    const prod = { NODE_ENV: "production", STAFF_PII_ALLOW_DEV_KEY: "1" };
    const flagged = await touchKey(prod, "STAFF_PII_KEY");
    expect(flagged.code).not.toBe(0);
    expect(flagged.stderr).toContain("refused in production");

    const missing = await touchKey({ NODE_ENV: "production" }, "STAFF_PII_KEY");
    expect(missing.code).not.toBe(0);
    expect(missing.stderr).toContain("STAFF_PII_KEY is required");
  });

  test("the index key is validated like STAFF_PII_KEY and must differ from it", async () => {
    const badIndex = await touchKey({ NODE_ENV: "production", STAFF_PII_KEY: validKey, STAFF_PII_INDEX_KEY: "short" }, "STAFF_PII_KEY");
    expect(badIndex.code).not.toBe(0);
    expect(badIndex.stderr).toContain("STAFF_PII_INDEX_KEY must be 32 bytes");

    const same = await touchKey({ NODE_ENV: "production", STAFF_PII_KEY: validKey, STAFF_PII_INDEX_KEY: validKey }, "STAFF_PII_KEY");
    expect(same.code).not.toBe(0);
    expect(same.stderr).toContain("must differ");

    const ok = await touchKey({ NODE_ENV: "production", STAFF_PII_KEY: validKey, STAFF_PII_INDEX_KEY: validIndexKey }, "STAFF_PII_KEY");
    expect(ok.code).toBe(0);
  });

  test("production boot refuses a missing STAFF_PII_KEY or STAFF_PII_INDEX_KEY and accepts both valid (child process)", async () => {
    const envPath = fileURLToPath(new URL("../env.ts", import.meta.url));
    const base = {
      PATH: process.env.PATH ?? "",
      NODE_ENV: "production",
      DATABASE_URL: "postgres://u:p@db.example.com:5432/gestiaph",
      BETTER_AUTH_URL: "https://auth.example.com",
      BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
      WEB_ORIGIN: "https://app.example.com",
      PUBLIC_SITE_URL: "https://www.example.com",
      PUBLIC_APP_URL: "https://app.example.com",
      API_PUBLIC_URL: "https://api.example.com",
      PORTERIA_DOC_MASTER_KEY: randomBytes(32).toString("base64"),
      WORKER_DOC_MASTER_KEY: randomBytes(32).toString("base64"),
      VENDOR_BID_SEAL_KEY: randomBytes(32).toString("base64"),
      AI_AGENT_TOKEN_SECRET: "test-agent-token-secret-at-least-32-chars",
    };
    const run = async (env: Record<string, string>) => {
      const proc = Bun.spawn([process.execPath, "-e", `import { assertServerEnv } from ${JSON.stringify(envPath)}; assertServerEnv();`], {
        env,
        stdout: "pipe",
        stderr: "pipe",
      });
      const stderr = await new Response(proc.stderr).text();
      return { code: await proc.exited, stderr };
    };

    const missing = await run(base);
    expect(missing.code).not.toBe(0);
    expect(missing.stderr).toContain("STAFF_PII_KEY");

    const onlyEncryption = await run({ ...base, STAFF_PII_KEY: validKey });
    expect(onlyEncryption.code).not.toBe(0);
    expect(onlyEncryption.stderr).toContain("STAFF_PII_INDEX_KEY is required");

    const valid = await run({ ...base, STAFF_PII_KEY: validKey, STAFF_PII_INDEX_KEY: validIndexKey });
    expect(valid.code).toBe(0);
  });
});
