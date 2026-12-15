/**
 * Host-side secret vault interface (#581, ADR-032 S1b/P1, ADR-053).
 *
 * Secrets live outside the agent file store and outside the agent container,
 * on the host, and they never reach the model. This module is only the
 * interface plus a default-deny implementation: there is no filesystem
 * fallback, no environment-variable fallback and no file-backed key store
 * here. A real deployment injects a host implementation backed by the
 * platform KMS/Vault provisioned by SRE (ADR-032 slice S1b); until that
 * exists, `DenyAllSecretVault` refuses every operation.
 *
 * Access pattern is brokered use, not value hand-out to the agent:
 * `withSecret` runs a host-side callback with the secret and returns only
 * the callback result. `hasSecret` answers existence only. Nothing in this
 * interface returns a secret to agent/model-facing code; host callers must
 * never place a vault secret into a prompt, a tool argument or a log line
 * (the NATS transport already scrubs configured secrets from errors).
 *
 * References are namespaced names such as `model:openai` or
 * `mcp:calendar`, never file paths. File-backed reads are refused at the
 * boundary: refs containing path separators, traversal, or credential-file
 * suffixes are rejected before any delegate runs, so a caller cannot point
 * the vault at `secret-storage.key` or a credentials JSON file.
 *
 * Gap: the upstream Electron stores (`secret-storage-cipher.ts` key-file
 * fallback and the file-backed credential stores in upstream/src/main) are
 * vendored desktop code and are not removed by this module. Removing them
 * needs the S1b KMS/Vault deployment and an upstream/main restructure; what
 * this change closes is the GestiaPH adapter boundary, which had no vault
 * at all and now fails closed until a host vault is injected.
 */

export type SecretRef = string;

const SECRET_REF_PATTERN = /^[a-z][a-z0-9_-]*:[a-z][a-z0-9_.-]*$/;
const SECRET_REF_MAX_LENGTH = 128;
const SECRET_VALUE_MAX_LENGTH = 8192;

export class InvalidSecretRefError extends Error {
  constructor() {
    super("invalid secret reference");
    this.name = "InvalidSecretRefError";
  }
}

export class InvalidSecretValueError extends Error {
  constructor() {
    super("invalid secret value");
    this.name = "InvalidSecretValueError";
  }
}

/** Raised when no host vault is configured or the ref is absent upstream. */
export class SecretVaultUnavailableError extends Error {
  constructor() {
    super("secret vault is not configured");
    this.name = "SecretVaultUnavailableError";
  }
}

/**
 * Validates one secret reference. Refs are `namespace:name` tokens; paths,
 * traversal segments, wildcards and credential-file names never pass.
 */
export function assertSecretRef(value: unknown): SecretRef {
  if (typeof value !== "string" || value.length === 0 || value.length > SECRET_REF_MAX_LENGTH) {
    throw new InvalidSecretRefError();
  }
  if (
    value.includes("/") ||
    value.includes("\\") ||
    value.includes("..") ||
    value.includes("*") ||
    /\.(key|json|pem|env)$/.test(value)
  ) {
    throw new InvalidSecretRefError();
  }
  if (!SECRET_REF_PATTERN.test(value)) throw new InvalidSecretRefError();
  return value;
}

/** Host-side vault. Implementations run on the host, never inside the agent. */
export interface HostSecretVault {
  /** Existence only; never returns the secret value. */
  hasSecret(ref: SecretRef): Promise<boolean>;
  /** Brokered host-side use: runs `use` with the secret, returns only its result. */
  withSecret<T>(ref: SecretRef, use: (secret: string) => Promise<T>): Promise<T>;
  /** Host provisioning only. Agent/model-facing code must not call this. */
  putSecret(ref: SecretRef, value: string): Promise<void>;
  deleteSecret(ref: SecretRef): Promise<void>;
}

/**
 * Default vault used when no KMS/Vault implementation has been injected.
 * Every operation fails closed and callbacks are never invoked, so a missing
 * vault can never silently degrade into file-backed or empty secrets.
 */
export class DenyAllSecretVault implements HostSecretVault {
  async hasSecret(_ref: SecretRef): Promise<boolean> {
    return false;
  }

  async withSecret<T>(_ref: SecretRef, _use: (secret: string) => Promise<T>): Promise<T> {
    throw new SecretVaultUnavailableError();
  }

  async putSecret(_ref: SecretRef, _value: string): Promise<void> {
    throw new SecretVaultUnavailableError();
  }

  async deleteSecret(_ref: SecretRef): Promise<void> {
    throw new SecretVaultUnavailableError();
  }
}

/**
 * Wraps a host-injected vault implementation, validating refs and values on
 * every call before delegating. There is deliberately no filesystem or
 * environment construction path: the only way to get a working vault is to
 * inject one from host code that owns the KMS/Vault credentials.
 */
export function createHostSecretVault(implementation: HostSecretVault): HostSecretVault {
  if (!implementation) throw new SecretVaultUnavailableError();
  return Object.freeze({
    hasSecret: async (ref: SecretRef) => implementation.hasSecret(assertSecretRef(ref)),
    withSecret: async <T>(ref: SecretRef, use: (secret: string) => Promise<T>) =>
      implementation.withSecret(assertSecretRef(ref), use),
    putSecret: async (ref: SecretRef, value: string) => {
      const checkedRef = assertSecretRef(ref);
      if (typeof value !== "string" || value.length === 0 || value.length > SECRET_VALUE_MAX_LENGTH) {
        throw new InvalidSecretValueError();
      }
      await implementation.putSecret(checkedRef, value);
    },
    deleteSecret: async (ref: SecretRef) => implementation.deleteSecret(assertSecretRef(ref)),
  });
}

/** Brokered use helper: validates the ref first, then delegates to the vault. */
export async function runWithHostSecret<T>(
  vault: HostSecretVault,
  ref: unknown,
  use: (secret: string) => Promise<T>,
): Promise<T> {
  return vault.withSecret(assertSecretRef(ref), use);
}
