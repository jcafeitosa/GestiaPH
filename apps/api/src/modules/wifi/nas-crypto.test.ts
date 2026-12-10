// M70 fatia 2b: material de NAS. Hash de API key, cifrado del secreto RADIUS y detección de manipulación.
import { describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import {
  apiKeyMatches,
  decryptRadiusSecret,
  encryptRadiusSecret,
  generateNasApiKey,
  generateRadiusSecret,
  hashNasApiKey,
  parseEncryptionKey,
} from "./nas-crypto.ts";

describe("NAS key material", () => {
  test("API keys are high-entropy and match only their own hash", () => {
    const k1 = generateNasApiKey();
    const k2 = generateNasApiKey();
    expect(k1).not.toBe(k2);
    expect(k1.length).toBeGreaterThanOrEqual(40);
    const pepper = randomBytes(32);
    expect(apiKeyMatches(k1, hashNasApiKey(k1, pepper), pepper)).toBe(true);
    expect(apiKeyMatches(k2, hashNasApiKey(k1, pepper), pepper)).toBe(false);
  });

  test("API key hashes depend on the server pepper", () => {
    const k = generateNasApiKey();
    const stored = hashNasApiKey(k, randomBytes(32));
    expect(apiKeyMatches(k, stored, randomBytes(32))).toBe(false);
  });

  test("RADIUS secrets round-trip through AES-256-GCM and tampering is detected", () => {
    const key = randomBytes(32);
    const secret = generateRadiusSecret();
    const enc = encryptRadiusSecret(secret, key);
    expect(enc).not.toContain(secret);
    expect(decryptRadiusSecret(enc, key)).toBe(secret);
    const [v, iv, tag, ct] = enc.split(":");
    const flipped = Buffer.from(ct!, "base64");
    flipped[0] = flipped[0]! ^ 1;
    expect(() => decryptRadiusSecret([v, iv, tag, flipped.toString("base64")].join(":"), key)).toThrow();
    expect(() => decryptRadiusSecret(enc, randomBytes(32))).toThrow();
  });

  test("the encryption key must be exactly 32 bytes", () => {
    expect(parseEncryptionKey(undefined)).toBeNull();
    expect(parseEncryptionKey(randomBytes(16).toString("base64"))).toBeNull();
    expect(parseEncryptionKey(randomBytes(32).toString("base64"))?.length).toBe(32);
  });
});
