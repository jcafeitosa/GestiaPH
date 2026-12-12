// Material criptográfico de los NAS (M70 fatia 2b). Sin dependencias: node:crypto.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const GCM_TAG_LENGTH = 16;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;
const SCRYPT_KEY_LENGTH = 32;

/** API key de FreeRADIUS para un NAS: 32 bytes aleatorios en base64url. Se muestra una sola vez. */
export function generateNasApiKey(): string {
  return randomBytes(32).toString("base64url");
}

/** Secreto compartido RADIUS del NAS: 24 bytes aleatorios en base64url (más de 20 caracteres). */
export function generateRadiusSecret(): string {
  return randomBytes(24).toString("base64url");
}

/**
 * Hash de la API key con scrypt y sal por fila. Formato: scrypt$<salt>$<hash>, en base64.
 * Verificar requiere el hash guardado; la clave en claro no se almacena.
 */
export function hashNasApiKey(apiKey: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(apiKey, salt, SCRYPT_KEY_LENGTH, SCRYPT_PARAMS);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function apiKeyMatches(presented: string, stored: string): boolean {
  const [scheme, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = scryptSync(presented, Buffer.from(saltB64, "base64"), expected.length, SCRYPT_PARAMS);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Clave de cifrado de secretos RADIUS: 32 bytes en base64 (RADIUS_NAS_SECRET_KEY). */
export function parseEncryptionKey(raw: string | undefined): Buffer | null {
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

/** Cifra con AES-256-GCM. Formato: v1:<iv>:<tag>:<ciphertext>, todo en base64. */
export function encryptRadiusSecret(plain: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: GCM_TAG_LENGTH });
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${ct.toString("base64")}`;
}

/** Descifra; lanza si el formato o la autenticación GCM no cuadran. */
export function decryptRadiusSecret(stored: string, key: Buffer): string {
  const [version, iv, tag, ct] = stored.split(":");
  if (version !== "v1" || !iv || !tag || !ct) throw new Error("unsupported radius secret format");
  const authTag = Buffer.from(tag, "base64");
  if (authTag.length !== GCM_TAG_LENGTH) throw new Error("unsupported radius secret format");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"), { authTagLength: GCM_TAG_LENGTH });
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(Buffer.from(ct, "base64")), decipher.final()]).toString("utf8");
}
