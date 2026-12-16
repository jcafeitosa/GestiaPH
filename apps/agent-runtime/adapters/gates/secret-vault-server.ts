/**
 * Initial server-side secret vault (#581, ADR-055).
 *
 * This module runs only on the host, next to the secret broker. It must never
 * be imported by agent-container code: the agent holds no product secret and
 * no environment fallback exists on its side. A ref such as `model:openai`
 * resolves to the server-process environment variable
 * `GESTIAPH_SECRET_MODEL_OPENAI`, injected by the deployment. Replacing this
 * implementation with HashiCorp Vault or a cloud KMS keeps the
 * `HostSecretVault` interface unchanged.
 *
 * The environment implementation is read-only: provisioning happens through
 * the deployment environment (and later through the KMS/Vault admin path),
 * never through an agent-reachable call.
 */

import {
  assertSecretRef,
  SecretVaultUnavailableError,
  type HostSecretVault,
  type SecretRef,
} from "./secret-vault.ts";

const ENV_PREFIX = "GESTIAPH_SECRET_";
const ENV_NAME_PATTERN = /[^A-Z0-9]+/g;

/** Maps a validated secret ref to its server environment variable name. */
export function secretEnvName(ref: SecretRef): string {
  const checked = assertSecretRef(ref);
  const name = checked.replace(":", "_").toUpperCase().replace(ENV_NAME_PATTERN, "_");
  return `${ENV_PREFIX}${name}`;
}

export interface EnvSecretVaultOptions {
  /** Server-process environment (injected so tests never touch process.env). */
  env: Readonly<Record<string, string | undefined>>;
}

/**
 * Host-side vault backed by the server process environment. This is the
 * initial implementation behind the vault interface; it is replaced by a
 * managed KMS/Vault implementation without touching agent code.
 */
export class EnvSecretVault implements HostSecretVault {
  readonly #env: Readonly<Record<string, string | undefined>>;

  constructor(options: EnvSecretVaultOptions) {
    if (!options?.env) throw new SecretVaultUnavailableError();
    this.#env = options.env;
  }

  #value(ref: SecretRef): string | undefined {
    const value = this.#env[secretEnvName(ref)];
    return value && value.length > 0 ? value : undefined;
  }

  async hasSecret(ref: SecretRef): Promise<boolean> {
    assertSecretRef(ref);
    return this.#value(ref) !== undefined;
  }

  async withSecret<T>(ref: SecretRef, use: (secret: string) => Promise<T>): Promise<T> {
    const value = this.#value(ref);
    if (value === undefined) throw new SecretVaultUnavailableError();
    return use(value);
  }

  async putSecret(_ref: SecretRef, _value: string): Promise<void> {
    throw new SecretVaultUnavailableError();
  }

  async deleteSecret(_ref: SecretRef): Promise<void> {
    throw new SecretVaultUnavailableError();
  }
}
