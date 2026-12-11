// Event payloads must not carry personal data (ADR-024, ADR-020). Events are immutable and are
// relayed to other systems, so PII written here cannot be erased later. This guard is a
// fail-closed key scan run by appendEvents before anything is written.

/**
 * Default forbidden keys. Matching is case-insensitive and ignores `_`, `-` and spaces, so
 * `Document_Number`, `document-number` and `documentNumber` all match `document_number`.
 * Keys are matched exactly (not by substring), so `username` is not flagged by `name`
 * unless `name` itself appears as a key.
 */
export const DEFAULT_FORBIDDEN_PAYLOAD_KEYS: readonly string[] = [
  "email",
  "correo",
  "phone",
  "telefono",
  "celular",
  "nombre",
  "name",
  "documento",
  "document_number",
  "nit",
  "address",
  "direccion",
  "choice",
];

export class PiiInPayloadError extends Error {
  constructor(
    readonly path: string,
    readonly key: string,
  ) {
    super(`event payload contains forbidden key "${key}" at ${path}`);
    this.name = "PiiInPayloadError";
  }
}

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[_\-\s]/g, "");
}

/**
 * Throws PiiInPayloadError if any object key in `payload` (at any depth, including inside arrays)
 * matches the default list or `extraForbiddenKeys`. `extraForbiddenKeys` adds to the defaults; it
 * cannot remove them.
 */
export function assertNoPiiInPayload(payload: unknown, extraForbiddenKeys: readonly string[] = []): void {
  const forbidden = new Set([...DEFAULT_FORBIDDEN_PAYLOAD_KEYS, ...extraForbiddenKeys].map(normalizeKey));
  scan(payload, "payload", forbidden);
}

function scan(value: unknown, path: string, forbidden: Set<string>): void {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) scan(value[i], `${path}[${i}]`, forbidden);
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (forbidden.has(normalizeKey(key))) throw new PiiInPayloadError(path, key);
      scan(child, `${path}.${key}`, forbidden);
    }
  }
}
