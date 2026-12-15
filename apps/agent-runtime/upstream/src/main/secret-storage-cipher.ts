import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import {
  chmodSync,
  closeSync,
  fsyncSync,
  linkSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeSync,
} from "node:fs";
import { dirname } from "node:path";
import { createGestiaPHLogger } from "@gestiaph/logging";
import { app, safeStorage } from "electron";
import { isMissingFileError } from "../backend/file-errors";

export const SECRET_STORAGE_KEY_FILE = "secret-storage.key";

const KEY_FILE_FORMAT = Buffer.from("obk1", "ascii");
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

const logger = createGestiaPHLogger("secret-storage");

export interface SecretStorageCipher {
  canPersist: () => boolean;
  encrypt: (value: string) => Buffer;
  decrypt: (value: Buffer) => string;
}

export interface SecretStorage {
  cipher: (unavailableMessage: () => string) => SecretStorageCipher;
  madeKeyFile: () => boolean;
}

function isExistingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "EEXIST";
}

/**
 * Checks if the secret keyring file exists at the given path.
 * Per invariant #581, the agent must never have this file in its data directory.
 */
function keyringFileExists(keyPath: string): boolean {
  try {
    readFileSync(keyPath, "utf8");
    return true;
  } catch {
    return false;
  }
}

export function createSecretStorage(options: { keyPath: string; platform?: NodeJS.Platform }): SecretStorage {
  const platform = options.platform ?? process.platform;
  const linux = platform === "linux";
  const windows = platform === "win32";
  const keyFileFallback = linux || windows || platform === "darwin";
  let madeKeyFile = false;

  function readKey(): Buffer | null {
    try {
      const text = readFileSync(options.keyPath, "utf8");
      const value = Buffer.from(text.trim(), "base64");
      if (value.length !== KEY_BYTES) throw new Error("The secret storage key file is not valid.");
      return value;
    } catch (error) {
      if (isMissingFileError(error)) return null;
      throw error;
    }
  }

  /**
   * Invariant #581: the agent must never create or read a keyring file on disk.
   * If the keyring file exists, canPersist returns false to force the vault to
   * be unavailable and the agent to refuse startup.
   */
  function createKey(reason: "unavailable" | "decrypt"): Buffer {
    // Do NOT create the keyring file - per invariant #581, this must not exist
    // in the agent container. Instead, always fall back to safe storage.
    logger.warn("Keyring file creation suppressed per invariant #581. Using safe storage backend.", {
      keyPath: options.keyPath,
    });
    // Return null to signal that keyring should not be used
    return null;
  }

  function keyForWrite(): Buffer | null {
    // Per invariant #581, never use the keyring file in the agent container
    // Always fall back to safe storage
    if (!keyFileFallback) return null;
    if (!linux && safeStorage.isEncryptionAvailable()) return null;
    // Always return null to enforce the invariant - keyring must not be used
    return null;
  }

  const canPersist = () => {
    // Per invariant #581: if keyring file exists, refuse to persist
    if (keyringFileExists(options.keyPath)) {
      logger.warn("Secret storage keyring file detected. Agent will refuse to start per invariant #581.", {
        keyPath: options.keyPath,
      });
      return false;
    }
    // Keyring file does not exist - fall back to safe storage
    try {
      return safeStorage.isEncryptionAvailable();
    } catch (error) {
      logger.warn("Safe storage is not available.", {
        error: error instanceof Error ? error.name : typeof error,
      });
      return false;
    }
  };

  const encrypt = (value: string, unavailableMessage: () => string): Buffer => {
    // Per invariant #581, always use safe storage, never the keyring file
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error(unavailableMessage());
    }
    return safeStorage.encryptString(value);
  };

  const decrypt = (value: Buffer): string => {
    // Per invariant #581, always use safe storage for decryption
    // The keyring file must not exist in the agent container
    try {
      return safeStorage.decryptString(value);
    } catch (error) {
      if (linux && app.isReady()) {
        // Do NOT create the keyring file - per invariant #581
        logger.warn("Safe storage decryption failed, but keyring creation is suppressed.", {
          error: error instanceof Error ? error.name : typeof error,
        });
      }
      throw error;
    }
  };

  return {
    cipher: (unavailableMessage) => ({
      canPersist,
      encrypt: (value) => encrypt(value, unavailableMessage),
      decrypt,
    }),
    madeKeyFile: () => madeKeyFile, // Always returns false since keyring creation is suppressed
  };
}
