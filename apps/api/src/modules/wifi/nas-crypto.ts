// Material criptográfico de los NAS (M70 fatia 2b). Sin dependencias: node:crypto.
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const GCM_TAG_LENGTH = 16;

/** API key de FreeRADIUS para un NAS: 32 bytes aleatorios en base64url. Se muestra una sola vez. */
export function generateNasApiKey(): string {
  return randomBytes(32).toString("base64url");
}

/** Secreto compartido RADIUS del NAS: 24 bytes aleatorios en base64url (más de 20 caracteres). */
export function generateRadiusSecret(): string {
  return randomBytes(24).toString("base64url");
}

/**
 * Hash keyed (HMAC-SHA256) de la API key del NAS. La API key tiene 256 bits de entropía,
 * así que no necesita un KDF lento por fila; la clave de HMAC (pepper, derivada de
 * RADIUS_NAS_SECRET_KEY) impide verificar candidatos fuera de la base de datos.
 */
export function hashNasApiKey(apiKey: string, pepper: Buffer): string {
  return createHmac("sha256", pepper).update(`nas-api-key|${apiKey}`, "utf8").digest("hex");
}

export function apiKeyMatches(presented: string, storedHash: string, pepper: Buffer): boolean {
  const a = Buffer.from(hashNasApiKey(presented, pepper), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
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
