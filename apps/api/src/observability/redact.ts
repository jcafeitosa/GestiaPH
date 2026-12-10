/**
 * PII redaction for logs and span attributes (G-OBS-DASHBOARD, PLAT-20).
 *
 * Two layers: field names that are personal data are masked whatever their value, and string values
 * are scanned for e-mails, IPv4 addresses and bearer tokens. Anything emitted to logs or spans goes
 * through `redactForLog` first. The test suite scans serialized output for leaks.
 */

const REDACTED = "[REDACTED]";

/** Keys whose values are masked whatever they contain (compared case-insensitively, `-` and `_` ignored). */
const SENSITIVE_KEYS = new Set(
  [
    "email",
    "name",
    "firstName",
    "lastName",
    "phone",
    "telefono",
    "ip",
    "ipAddress",
    "ip_address",
    "x-real-ip",
    "authorization",
    "cookie",
    "password",
    "token",
    "secret",
    "documentNumber",
    "document_number",
    "cedula",
    // M43 vendor portal: the single-use invitation token travels in this header (B3).
    "x-vendor-token",
    "vendorToken",
  ].map(normalizeKey),
);

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[-_]/g, "");
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const IPV4_RE = /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
/** M43: the public vendor-portal path. Everything after the prefix is masked (the old shape carried the token there). */
const VENDOR_PATH_RE = /\/v1\/public\/vendor-bids\/[^\s?#"'`]*/g;
/** M43: the web invitation link. The token sits in the fragment (#<token>); the fragment and any path tail are masked. */
const VENDOR_LINK_RE = /\/proveedor\/invitacion(?:[#/?][^\s"'`]*)?/g;

/** Replaces e-mails, IPv4 addresses, bearer tokens and vendor-portal tokens inside free text. */
export function redactText(text: string): string {
  return text
    .replace(BEARER_RE, `Bearer ${REDACTED}`)
    .replace(VENDOR_PATH_RE, `/v1/public/vendor-bids/${REDACTED}`)
    .replace(VENDOR_LINK_RE, `/proveedor/invitacion#${REDACTED}`)
    .replace(EMAIL_RE, REDACTED)
    .replace(IPV4_RE, REDACTED);
}

/** Recursively redacts a log payload. Plain objects, arrays and strings are handled; other values pass through. */
export function redactForLog(value: unknown, depth = 0): unknown {
  if (depth > 8) return REDACTED;
  if (typeof value === "string") return redactText(value);
  if (Array.isArray(value)) return value.map((v) => redactForLog(v, depth + 1));
  if (value instanceof Error) {
    return { name: value.name, message: redactText(value.message) };
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value)) {
      out[key] = SENSITIVE_KEYS.has(normalizeKey(key)) ? REDACTED : redactForLog(v, depth + 1);
    }
    return out;
  }
  return value;
}

/** Finds PII-looking fragments in serialized output. Used by tests to prove that nothing leaks. */
export function findPiiLeaks(serialized: string): string[] {
  return [...serialized.matchAll(EMAIL_RE), ...serialized.matchAll(IPV4_RE)].map((m) => m[0]);
}
