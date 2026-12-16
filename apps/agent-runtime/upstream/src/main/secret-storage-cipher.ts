import { readFileSync } from "node:fs";
import { createGestiaPHLogger } from "@gestiaph/logging";
import { app, safeStorage } from "electron";

export const SECRET_STORAGE_KEY_FILE = "secret-storage.key";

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
    madeKeyFile: () => false, // Always returns false since keyring creation is suppressed
  };
}
