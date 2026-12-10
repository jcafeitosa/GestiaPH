// The only production module that reads process.env. Each variable: name (default) -> consumer.
// APP_ENV (unset: NODE_ENV if set, else production = fail closed; development | production) -> this file
// NODE_ENV (unset: derived from APP_ENV; "test" only under bun test, which sets it) -> auth, db/client, db/seed, integrations/agents/well-known
// GESTIAPH_E0_DEV_AUTH (off; 1 refused unless dev/test) -> app, tenant/auth-dev
// WEB_ORIGIN (http://localhost:5173 in dev/test; required by assertServerEnv) -> app, auth
// DATABASE_URL (required) -> db/client, db/migrate, drizzle.config.ts
// TEST_DATABASE_URL (empty; read only under bun test) -> db/client, test suites
// BETTER_AUTH_URL (required by assertServerEnv) -> auth, integrations/agents/mcp-transport
// BETTER_AUTH_SECRET (required by assertServerEnv) -> auth
// PUBLIC_SITE_URL (required by assertServerEnv) -> integrations/agents/agent-card
// PUBLIC_APP_URL (required by assertServerEnv) -> integrations/openbot/tools
// API_PUBLIC_URL (empty; required in production) -> integrations/agents/well-known
// GMAIL_USER, GMAIL_APP_PASSWORD, EMAIL_FROM (empty; required in production) -> auth/email-sender
// EMAIL_OUTBOX_FILE (tmpdir()/gestiaph-email-outbox.jsonl) -> auth/auth
// PORT (3000) -> index.ts
// GESTIAPH_VERSION (0.1.0) -> health.ts
// SEED_DEV_PASSWORD (required by seed, >= 12 chars) -> db/seed.ts
// WOMPI_ENV, WOMPI_PUBLIC_KEY, WOMPI_PRIVATE_KEY, WOMPI_INTEGRITY_SECRET, WOMPI_EVENTS_SECRET (unset = Wompi off) -> wompi/config.ts
// STAFF_PII_KEY (production: required, 32 bytes in standard base64) -> security/field-crypto.ts (AES-GCM, keyId k1)
// STAFF_PII_INDEX_KEY (production: required, 32 bytes in standard base64; separate from STAFF_PII_KEY) -> security/field-crypto.ts (blind index)
// STAFF_PII_ALLOW_DEV_KEY (unset or 0; 1 = use the fixed dev keys outside production; refused in production) -> both keys above
//
// Boot checks, run when this module loads:
// - APP_ENV, when set, must be development or production. "test" is accepted only with NODE_ENV=test (bun test).
// - APP_ENV and NODE_ENV must agree. One exception: NODE_ENV=test with APP_ENV=development, because bun test sets
//   NODE_ENV=test and must not fail under a development .env.
// - GESTIAPH_E0_DEV_AUTH=1 is refused outside development/test.
// - STAFF_PII_KEY and STAFF_PII_INDEX_KEY, when set, must be 32 bytes in standard base64 and differ (checked here, not at use).
// - The fixed dev keys are used only under NODE_ENV=test or with STAFF_PII_ALLOW_DEV_KEY=1; never with NODE_ENV=production.
// DB tooling (migrate, seed, drizzle-kit) needs DATABASE_URL and nothing else: no HTTP variable is checked here.
// The HTTP server (src/index.ts) calls assertServerEnv() to require its production variables.
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Required values are read lazily: importing this module never fails for them, only using a missing value does.
function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function optional(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}

const appEnvRaw = optional("APP_ENV");
const nodeEnvRaw = optional("NODE_ENV");

if (appEnvRaw !== undefined && appEnvRaw !== "development" && appEnvRaw !== "production" && appEnvRaw !== "test") {
  throw new Error(`APP_ENV must be one of: development, production (got APP_ENV=${appEnvRaw})`);
}
if (appEnvRaw === "test" && nodeEnvRaw !== "test") {
  throw new Error("APP_ENV=test is reserved for bun test and requires NODE_ENV=test; allowed values: development, production");
}

// Without APP_ENV only bun test (NODE_ENV=test) is non-production: an inherited NODE_ENV=development must not open dev mode.
const NODE_ENV = appEnvRaw ?? (nodeEnvRaw === "test" ? "test" : "production");
if (
  appEnvRaw !== undefined &&
  nodeEnvRaw !== undefined &&
  appEnvRaw !== nodeEnvRaw &&
  !(nodeEnvRaw === "test" && appEnvRaw === "development")
) {
  throw new Error(`APP_ENV=${appEnvRaw} conflicts with NODE_ENV=${nodeEnvRaw}; unset one or make them match`);
}

/** Dev-only behaviour (dev auth, the email outbox, the seed) is allowed only for these values. */
export const DEV_NODE_ENVS: Record<string, true> = { development: true, test: true };
const IS_DEV = DEV_NODE_ENVS[NODE_ENV] === true;
const DEV_AUTH = process.env.GESTIAPH_E0_DEV_AUTH === "1";
const WEB_ORIGIN = optional("WEB_ORIGIN") ?? (IS_DEV ? "http://localhost:5173" : "");

if (DEV_AUTH && !IS_DEV) {
  throw new Error(`GESTIAPH_E0_DEV_AUTH=1 requires NODE_ENV=development or test (got NODE_ENV=${NODE_ENV})`);
}

/**
 * STAFF_PII_KEY / STAFF_PII_INDEX_KEY: 32 random bytes in standard base64 (openssl rand -base64 32). Strict: the decoded
 * length must be 32 and re-encoding must give the same string. The value is never echoed in the error.
 */
export function assertStaffPiiKeyFormat(value: string, name = "STAFF_PII_KEY"): void {
  const bytes = Buffer.from(value, "base64");
  if (bytes.length !== 32 || bytes.toString("base64") !== value) {
    throw new Error(`${name} must be 32 bytes in standard base64 (generate with: openssl rand -base64 32)`);
  }
}

/**
 * Dev keys: fixed, so local data and tests are reproducible. Two different keys, so the index key never equals the
 * encryption key. They are used only under NODE_ENV=test or with STAFF_PII_ALLOW_DEV_KEY=1 (explicit), never in production.
 */
const DEV_STAFF_PII_KEY = createHash("sha256").update("gestiaph-dev-only:staff-pii-key:v1").digest("base64");
const DEV_STAFF_PII_INDEX_KEY = createHash("sha256").update("gestiaph-dev-only:staff-pii-index-key:v1").digest("base64");

const ALLOW_DEV_KEY_RAW = optional("STAFF_PII_ALLOW_DEV_KEY");
if (ALLOW_DEV_KEY_RAW !== undefined && ALLOW_DEV_KEY_RAW !== "0" && ALLOW_DEV_KEY_RAW !== "1") {
  throw new Error(`STAFF_PII_ALLOW_DEV_KEY must be 1 or 0 (got STAFF_PII_ALLOW_DEV_KEY=${ALLOW_DEV_KEY_RAW})`);
}
const ALLOW_DEV_KEY = ALLOW_DEV_KEY_RAW === "1";
if (ALLOW_DEV_KEY && NODE_ENV === "production") {
  throw new Error("STAFF_PII_ALLOW_DEV_KEY=1 is refused in production: the fixed dev keys never encrypt production data");
}
const DEV_KEYS_ALLOWED = NODE_ENV === "test" || ALLOW_DEV_KEY;

const STAFF_PII_KEY_AT_LOAD = optional("STAFF_PII_KEY");
const STAFF_PII_INDEX_KEY_AT_LOAD = optional("STAFF_PII_INDEX_KEY");
if (STAFF_PII_KEY_AT_LOAD !== undefined) assertStaffPiiKeyFormat(STAFF_PII_KEY_AT_LOAD, "STAFF_PII_KEY");
if (STAFF_PII_INDEX_KEY_AT_LOAD !== undefined) assertStaffPiiKeyFormat(STAFF_PII_INDEX_KEY_AT_LOAD, "STAFF_PII_INDEX_KEY");
if (STAFF_PII_KEY_AT_LOAD !== undefined && STAFF_PII_KEY_AT_LOAD === STAFF_PII_INDEX_KEY_AT_LOAD) {
  throw new Error("STAFF_PII_INDEX_KEY must differ from STAFF_PII_KEY (the index key is separate by design)");
}

/**
 * The key value for one staff PII variable: the configured value (format checked), or the dev key when dev keys are
 * allowed, or a refusal that says what to set. The refusal never echoes a value.
 */
function resolveStaffPiiKey(name: "STAFF_PII_KEY" | "STAFF_PII_INDEX_KEY", devValue: string): string {
  const value = optional(name);
  if (value !== undefined) {
    assertStaffPiiKeyFormat(value, name);
    return value;
  }
  if (DEV_KEYS_ALLOWED) return devValue;
  const hint =
    NODE_ENV === "production"
      ? ""
      : " For local development set STAFF_PII_ALLOW_DEV_KEY=1 (fixed dev key, never in production)";
  throw new Error(`${name} is required (generate with: openssl rand -base64 32).${hint}`);
}

const SERVER_REQUIRED = [
  "WEB_ORIGIN",
  "BETTER_AUTH_URL",
  "BETTER_AUTH_SECRET",
  "PUBLIC_SITE_URL",
  "PUBLIC_APP_URL",
  "API_PUBLIC_URL",
  "DATABASE_URL",
] as const;

/** Public origins the browser, Better Auth cookies and outbound links depend on (ADR-030). */
const PUBLIC_ORIGIN_VARS = ["BETTER_AUTH_URL", "WEB_ORIGIN", "PUBLIC_APP_URL", "PUBLIC_SITE_URL", "API_PUBLIC_URL"] as const;
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

/**
 * Production public URLs must be absolute https origins on a real host. A localhost default left in a production
 * .env would bind cookies and trustedOrigins to the wrong host without any error at boot.
 */
export function assertPublicOriginsForProduction(source: Record<string, string | undefined> = process.env): void {
  for (const name of PUBLIC_ORIGIN_VARS) {
    const raw = source[name]?.trim();
    if (!raw) continue; // presence is checked by required(); API_PUBLIC_URL may be empty outside production
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new Error(`${name} must be an absolute URL in production (got ${name}=${raw})`);
    }
    if (url.protocol !== "https:") throw new Error(`${name} must use https in production (got ${name}=${raw})`);
    if (LOCAL_HOSTNAMES.has(url.hostname)) {
      throw new Error(`${name} must not point to a local host in production (got ${name}=${raw})`);
    }
    if (name === "WEB_ORIGIN" || name === "BETTER_AUTH_URL") {
      if (url.pathname !== "/" || url.search || url.hash) {
        throw new Error(`${name} must be an origin without path, query or fragment in production (got ${name}=${raw})`);
      }
    }
  }
}

/** HTTP server boot (src/index.ts): outside development/test these have no defaults and must be set. */
export function assertServerEnv(): void {
  if (!IS_DEV) {
    for (const name of SERVER_REQUIRED) required(name);
    assertPublicOriginsForProduction(process.env);
  }
  // Staff PII keys are checked in every environment, dev included: a missing key fails at boot with its reason.
  resolveStaffPiiKey("STAFF_PII_KEY", DEV_STAFF_PII_KEY);
  resolveStaffPiiKey("STAFF_PII_INDEX_KEY", DEV_STAFF_PII_INDEX_KEY);
}

export const env = {
  get DATABASE_URL() {
    return required("DATABASE_URL");
  },
  get BETTER_AUTH_URL() {
    return required("BETTER_AUTH_URL");
  },
  get BETTER_AUTH_SECRET() {
    return required("BETTER_AUTH_SECRET");
  },
  get PUBLIC_SITE_URL() {
    return required("PUBLIC_SITE_URL");
  },
  get PUBLIC_APP_URL() {
    return required("PUBLIC_APP_URL");
  },
  /** Base64 of the 32-byte key that encrypts staff personal data (M52, AES-GCM). Required; the dev key only when allowed. */
  get STAFF_PII_KEY(): string {
    return resolveStaffPiiKey("STAFF_PII_KEY", DEV_STAFF_PII_KEY);
  },
  /** Base64 of the 32-byte key of the blind index (M52). Separate from STAFF_PII_KEY, so rotating that one keeps the index. */
  get STAFF_PII_INDEX_KEY(): string {
    return resolveStaffPiiKey("STAFF_PII_INDEX_KEY", DEV_STAFF_PII_INDEX_KEY);
  },
  get GESTIAPH_VERSION() {
    return process.env.GESTIAPH_VERSION ?? "0.1.0";
  },
  get SEED_DEV_PASSWORD(): string | undefined {
    return process.env.SEED_DEV_PASSWORD;
  },
  /** LiveKit server URL and keys as a plain record; loadLiveKitConfig takes it as an injectable source (ADR-028). */
  get LIVEKIT() {
    return {
      LIVEKIT_URL: process.env.LIVEKIT_URL,
      LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY,
      LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET,
    };
  },
  /** Wi-Fi de áreas comuns (M70 §5.2). La chave mestra só deriva a senha diária do convidado; nunca sai do servidor. */
  get WIFI() {
    return {
      WIFI_GUEST_MASTER_KEY: process.env.WIFI_GUEST_MASTER_KEY,
      RADIUS_NAS_SECRET_KEY: process.env.RADIUS_NAS_SECRET_KEY,
    };
  },
  /** Wompi keys and mode as a plain record; loadWompiConfigFromEnv takes it as an injectable source. */
  get WOMPI() {
    return {
      WOMPI_ENV: process.env.WOMPI_ENV,
      WOMPI_PUBLIC_KEY: process.env.WOMPI_PUBLIC_KEY,
      WOMPI_PRIVATE_KEY: process.env.WOMPI_PRIVATE_KEY,
      WOMPI_INTEGRITY_SECRET: process.env.WOMPI_INTEGRITY_SECRET,
      WOMPI_EVENTS_SECRET: process.env.WOMPI_EVENTS_SECRET,
    };
  },
  PORT: Number(process.env.PORT ?? 3000),
  EMAIL_OUTBOX_FILE: process.env.EMAIL_OUTBOX_FILE ?? join(tmpdir(), "gestiaph-email-outbox.jsonl"),
  TEST_DATABASE_URL: process.env.TEST_DATABASE_URL?.trim() ?? "",
  GMAIL_USER: process.env.GMAIL_USER?.trim() ?? "",
  GMAIL_APP_PASSWORD: process.env.GMAIL_APP_PASSWORD?.trim() ?? "",
  EMAIL_FROM: process.env.EMAIL_FROM?.trim() ?? "",
  WEB_ORIGIN,
  GESTIAPH_E0_DEV_AUTH: DEV_AUTH,
  API_PUBLIC_URL: process.env.API_PUBLIC_URL ?? "",
  NODE_ENV,
} as const;
