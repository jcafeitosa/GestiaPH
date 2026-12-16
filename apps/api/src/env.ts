// The only production module that reads process.env. Each variable: name (default) -> consumer.
// APP_ENV (unset: NODE_ENV if set, else production = fail closed; development | production) -> this file
// NODE_ENV (unset: derived from APP_ENV; "test" only under bun test, which sets it) -> auth, db/client, db/seed, integrations/agents/well-known
// GESTIAPH_E0_DEV_AUTH (off; 1 refused unless dev/test) -> app, tenant/auth-dev
// WEB_ORIGIN (http://localhost:5173 in dev/test; required by assertServerEnv) -> app, auth
// DATABASE_URL (required; the gestiaph_api login, P0 G-TENANT) -> db/client
// MIGRATE_DATABASE_URL (required by migrate and drizzle-kit; the table owner, never read by the API) -> db/migrate, drizzle.config.ts
// TEST_DATABASE_URL (empty; read only under bun test) -> db/client, test suites
// BETTER_AUTH_URL (required by assertServerEnv) -> auth, integrations/agents/mcp-transport
// BETTER_AUTH_SECRET (required by assertServerEnv) -> auth; also the fallback root of PARCEL_OTP_PEPPER and SIGNATURE_OTP_PEPPER
// PARCEL_OTP_PEPPER (unset: HMAC of BETTER_AUTH_SECRET with a purpose label) -> operations/parcel-handlers (OTP hash key only)
// SIGNATURE_OTP_PEPPER (unset: HMAC of BETTER_AUTH_SECRET with a purpose label) -> modules/signatures/store (M36 signature OTP hash key only)
// PUBLIC_SITE_URL (required by assertServerEnv) -> integrations/agents/agent-card
// PUBLIC_APP_URL (required by assertServerEnv) -> integrations/openbot/tools
// API_PUBLIC_URL (empty; required in production) -> integrations/agents/well-known
// GMAIL_USER, GMAIL_APP_PASSWORD, EMAIL_FROM (empty; required in production) -> auth/email-sender
// EMAIL_OUTBOX_FILE (tmpdir()/gestiaph-email-outbox.jsonl) -> auth/auth
// PORT (3000) -> index.ts
// SHUTDOWN_TIMEOUT_MS (25000; positive integer ms) -> shutdown.ts, read by index.ts at boot
// GESTIAPH_VERSION (0.1.0) -> health.ts
// PORTERIA_DOC_MASTER_KEY (unset = visitor document storage refused, 503) -> operations/visitor-document-crypto.ts
// SEED_DEV_PASSWORD (required by seed, >= 12 chars) -> db/seed.ts
// VENDOR_BID_SEAL_KEY (required outside development/test), VENDOR_BID_SEAL_KEY_VERSION (1), VENDOR_BID_SEAL_RETIRED_KEYS (empty),
//   VENDOR_BID_SEAL_ALLOW_DEV_KEY (off; "1" opts in to the development key, honoured only under development/test)
//   -> modules/procurement/vendor-bid-seal.ts (sealed M43 bids; never in the database or the repository)
// MOVE_PLATE_HMAC_KEY (unset = plates refused with 503; min 32 chars) -> modules/moves/move-rules.ts (plate HMAC, M18)
// WIFI_GUEST_MASTER_KEY (unset = guest widget 503, guest RADIUS login refused; min 32 chars, validated if set),
//   WIFI_GUEST_MASTER_KEY_VERSION (1), WIFI_GUEST_MASTER_KEY_PREVIOUS (unset; rotation overlap),
//   WIFI_GUEST_MASTER_KEY_PREVIOUS_VERSION (1; 0 = legacy pre-versioning format) -> modules/wifi/guest-password.ts (M70 §5.2)
// AI_DECISION_SUPPORT_ENABLED (off; "1" enables, read per call) -> modules/ai/service runDecisionSupport (M19 gate)
// REAL_PERSONAL_DATA_ENABLED (unset/"0" blocks real personal-data intake in production; "1" plus the per-tenant
//   coproperties.real_personal_data_enabled switch enables it; read per call) -> compliance/personal-data-gate (#421)
// VENDOR_BID_OPENING_ENABLED (unset: on in development/test, off in production; "1"/"0" explicit) -> app (M43 opening gate)
// VENDOR_BID_INTEGRITY_JOB_ENABLED (off; "1" starts the daily M43 integrity job) -> worker.ts (the gate host)
// PORTERIA_DOC_MASTER_KEY, WORKER_DOC_MASTER_KEY (base64, 32 bytes, distinct; required by assertServerEnv in production, validated if set elsewhere) -> F2 M3 porteria / M72 workers document encryption
// AI_AGENT_TOKEN_SECRET (>= 32 chars; required in production; AI_AGENT_TOKEN_ALLOW_DEV_KEY=1 for a dev key in dev/test) -> ai/agent-token
// WOMPI_ENV, WOMPI_PUBLIC_KEY, WOMPI_PRIVATE_KEY, WOMPI_INTEGRITY_SECRET, WOMPI_EVENTS_SECRET (unset = Wompi off) -> wompi/config.ts
// AUDIT_CHAIN_HMAC_KEY (base64, >= 32 bytes; unset = audit writes fail closed; DEV ONLY),
// AUDIT_CHAIN_HMAC_KEY_FILE (path to file with base64 key; production, secret store mount),
// AUDIT_CHECKPOINT_URL, AUDIT_CHECKPOINT_INTERVAL_MIN
//   -> modules/compliance/audit-log.ts, checkpoint-scheduler.ts (M34 audit chain)
// STAFF_PII_KEY (production: required, 32 bytes in standard base64) -> security/field-crypto.ts (AES-GCM, keyId k1)
// STAFF_PII_INDEX_KEY (production: required, 32 bytes in standard base64; separate from STAFF_PII_KEY) -> security/field-crypto.ts (blind index)
// STAFF_PII_ALLOW_DEV_KEY (unset or 0; 1 = use the fixed dev keys outside production; refused in production) -> both keys above
//
// Boot checks, run when this module loads:
// - APP_ENV, when set, must be development or production. "test" is accepted only with NODE_ENV=test (bun test).
// - APP_ENV and NODE_ENV must agree. One exception: NODE_ENV=test with APP_ENV=development, because bun test sets
//   NODE_ENV=test and must not fail under a development .env.
// - GESTIAPH_E0_DEV_AUTH=1 is refused outside development/test.
// - In development (never under bun test, i.e. raw NODE_ENV=test), assertServerEnv refuses non-local public
//   origins (PUBLIC_ORIGIN_VARS): dev mode must never serve real hosts fail-open (#454).
// - STAFF_PII_KEY and STAFF_PII_INDEX_KEY, when set, must be 32 bytes in standard base64 and differ (checked here, not at use).
// - The fixed dev keys are used only under NODE_ENV=test or with STAFF_PII_ALLOW_DEV_KEY=1; never with NODE_ENV=production.
// DB tooling (migrate, seed, drizzle-kit) needs MIGRATE_DATABASE_URL and nothing else: no HTTP variable is checked here.
// The HTTP server (src/index.ts) calls assertServerEnv() to require its production variables.
import { createHash } from "node:crypto";
import { createHmac } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	DEFAULT_GUEST_KEY_VERSION,
	MIN_GUEST_MASTER_KEY_LENGTH,
	parseGuestKeyVersion,
} from "./modules/wifi/guest-password.ts";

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

if (
	appEnvRaw !== undefined &&
	appEnvRaw !== "development" &&
	appEnvRaw !== "production" &&
	appEnvRaw !== "test"
) {
	throw new Error(
		`APP_ENV must be one of: development, production (got APP_ENV=${appEnvRaw})`,
	);
}
if (appEnvRaw === "test" && nodeEnvRaw !== "test") {
	throw new Error(
		"APP_ENV=test is reserved for bun test and requires NODE_ENV=test; allowed values: development, production",
	);
}

// Without APP_ENV only bun test (NODE_ENV=test) is non-production: an inherited NODE_ENV=development must not open dev mode.
const NODE_ENV = appEnvRaw ?? (nodeEnvRaw === "test" ? "test" : "production");
if (
	appEnvRaw !== undefined &&
	nodeEnvRaw !== undefined &&
	appEnvRaw !== nodeEnvRaw &&
	!(nodeEnvRaw === "test" && appEnvRaw === "development")
) {
	throw new Error(
		`APP_ENV=${appEnvRaw} conflicts with NODE_ENV=${nodeEnvRaw}; unset one or make them match`,
	);
}

/** Dev-only behaviour (dev auth, the email outbox, the seed) is allowed only for these values. */
export const DEV_NODE_ENVS: Record<string, true> = {
	development: true,
	test: true,
};
const IS_DEV = DEV_NODE_ENVS[NODE_ENV] === true;
const DEV_AUTH = process.env.GESTIAPH_E0_DEV_AUTH === "1";
const WEB_ORIGIN =
	optional("WEB_ORIGIN") ?? (IS_DEV ? "http://localhost:5173" : "");
/** Origin of the public marketing site. Only the public pilot-lead form may call the API from it (no credentials). Empty = no cross-origin access. */
const MARKETING_ORIGIN =
	optional("MARKETING_ORIGIN") ?? (IS_DEV ? "http://localhost:4321" : "");

if (DEV_AUTH && !IS_DEV) {
	throw new Error(
		`GESTIAPH_E0_DEV_AUTH=1 requires NODE_ENV=development or test (got NODE_ENV=${NODE_ENV})`,
	);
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
	// M43 sealed bids: a missing master key outside development/test refuses to boot (fail closed, CISO M3 §2).
	"VENDOR_BID_SEAL_KEY",
] as const;

/** Public origins the browser, Better Auth cookies and outbound links depend on (ADR-030). */
const PUBLIC_ORIGIN_VARS = [
	"BETTER_AUTH_URL",
	"WEB_ORIGIN",
	"PUBLIC_APP_URL",
	"PUBLIC_SITE_URL",
	"API_PUBLIC_URL",
	"MARKETING_ORIGIN",
] as const;
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

/**
 * Development boot guard (#454, CTO-seg 18): development disables the production requirements (secrets, https
 * origins, real mail), so it must never serve real hosts. A staged deploy that copies production origins into a
 * development .env would run fail-open; refuse to boot unless every set public origin points at a local host.
 * Test mode (bun test) is exempt: suites pin example.test origins without booting a public server.
 */
export function assertLocalOriginsForDevelopment(
	source: Record<string, string | undefined> = process.env,
): void {
	for (const name of PUBLIC_ORIGIN_VARS) {
		const raw = source[name]?.trim();
		if (!raw) continue;
		let url: URL;
		try {
			url = new URL(raw);
		} catch {
			throw new Error(
				`${name} must be an absolute URL pointing at a local host in development (got ${name}=${raw})`,
			);
		}
		if (!LOCAL_HOSTNAMES.has(url.hostname)) {
			throw new Error(
				`${name} must point to a local host in development (got ${name}=${raw}); development mode refuses non-local origins, use APP_ENV=production with https origins and real secrets for a public host`,
			);
		}
	}
}

/**
 * Production public URLs must be absolute https origins on a real host. A localhost default left in a production
 * .env would bind cookies and trustedOrigins to the wrong host without any error at boot.
 */
export function assertPublicOriginsForProduction(
	source: Record<string, string | undefined> = process.env,
): void {
	for (const name of PUBLIC_ORIGIN_VARS) {
		const raw = source[name]?.trim();
		if (!raw) continue; // presence is checked by required(); API_PUBLIC_URL may be empty outside production
		let url: URL;
		try {
			url = new URL(raw);
		} catch {
			throw new Error(
				`${name} must be an absolute URL in production (got ${name}=${raw})`,
			);
		}
		if (url.protocol !== "https:")
			throw new Error(
				`${name} must use https in production (got ${name}=${raw})`,
			);
		if (LOCAL_HOSTNAMES.has(url.hostname)) {
			throw new Error(
				`${name} must not point to a local host in production (got ${name}=${raw})`,
			);
		}
		if (name === "WEB_ORIGIN" || name === "BETTER_AUTH_URL") {
			if (url.pathname !== "/" || url.search || url.hash) {
				throw new Error(
					`${name} must be an origin without path, query or fragment in production (got ${name}=${raw})`,
				);
			}
		}
	}
}

/** Dev-only signing key for agent tokens (M42). Used only with AI_AGENT_TOKEN_ALLOW_DEV_KEY=1 in development or test. */
const AI_AGENT_TOKEN_DEV_KEY = "dev-only-ai-agent-token-key-do-not-use-in-production";

/**
 * Secret that signs the agent tokens of M42 (AgentPrincipal). Production requires AI_AGENT_TOKEN_SECRET (>= 32 chars).
 * The dev key is used only when AI_AGENT_TOKEN_ALLOW_DEV_KEY=1 and the environment is development or test.
 */
export function resolveAiAgentTokenSecret(
	source: Record<string, string | undefined> = process.env,
	dev = IS_DEV,
): string {
	const raw = source.AI_AGENT_TOKEN_SECRET?.trim();
	if (raw) {
		if (raw.length < 32) throw new Error("AI_AGENT_TOKEN_SECRET must be at least 32 characters");
		return raw;
	}
	if (dev && source.AI_AGENT_TOKEN_ALLOW_DEV_KEY === "1") return AI_AGENT_TOKEN_DEV_KEY;
	throw new Error(
		"AI_AGENT_TOKEN_SECRET is required (AI_AGENT_TOKEN_ALLOW_DEV_KEY=1 allows a dev key in development and test only)",
	);
}

const DOC_MASTER_KEY_VARS = [
	"PORTERIA_DOC_MASTER_KEY",
	"WORKER_DOC_MASTER_KEY",
] as const;

/**
 * Master keys that encrypt identity-document data (M3 portería, M72 workers). Each must be 32 random bytes in base64
 * and the two must differ (key separation: leaking one domain must not open the other). `required` is true in
 * production; elsewhere a key may be absent, but a malformed one still fails fast. Values are never echoed.
 */
export function assertDocMasterKeys(
	source: Record<string, string | undefined> = process.env,
	required = true,
): void {
	const seen = new Map<string, string>();
	for (const name of DOC_MASTER_KEY_VARS) {
		const raw = source[name]?.trim();
		if (!raw) {
			if (required)
				throw new Error(
					`${name} is required in production (generate with: openssl rand -base64 32)`,
				);
			continue;
		}
		if (
			!/^[A-Za-z0-9+/]+={0,2}$/.test(raw) ||
			Buffer.from(raw, "base64").length !== 32
		) {
			throw new Error(
				`${name} must be 32 random bytes encoded as base64 (openssl rand -base64 32)`,
			);
		}
		const clash = seen.get(raw);
		if (clash)
			throw new Error(
				`${name} must differ from ${clash} (separate keys per data domain)`,
			);
		seen.set(raw, name);
	}
}

/**
 * Wi-Fi guest master keys (RF-180, #452): the guest feature is opt-in (absent key = widget 503 and
 * RADIUS guest login refused), but a key that IS set must be strong and its version well-formed —
 * in every environment, at boot, values never echoed. Version 0 is the legacy pre-versioning format.
 */
export function assertWifiGuestMasterKeys(
	source: Record<string, string | undefined> = process.env,
): void {
	for (const name of ["WIFI_GUEST_MASTER_KEY", "WIFI_GUEST_MASTER_KEY_PREVIOUS"] as const) {
		const raw = source[name]?.trim();
		if (raw && raw.length < MIN_GUEST_MASTER_KEY_LENGTH) {
			throw new Error(
				`${name} must be at least ${MIN_GUEST_MASTER_KEY_LENGTH} characters (generate with: openssl rand -hex 32)`,
			);
		}
	}
	parseGuestKeyVersion(source.WIFI_GUEST_MASTER_KEY_VERSION, DEFAULT_GUEST_KEY_VERSION, "WIFI_GUEST_MASTER_KEY_VERSION");
	parseGuestKeyVersion(
		source.WIFI_GUEST_MASTER_KEY_PREVIOUS_VERSION,
		DEFAULT_GUEST_KEY_VERSION,
		"WIFI_GUEST_MASTER_KEY_PREVIOUS_VERSION",
	);
}

/** HTTP server boot (src/index.ts): outside development/test these have no defaults and must be set. */
export function assertServerEnv(): void {
	assertWifiGuestMasterKeys(process.env);
	if (IS_DEV) {
		// Raw NODE_ENV=test (bun test) stays exempt even with APP_ENV=development from a local .env, where the
		// derived NODE_ENV above reads "development": suites pin example.test origins without serving a public host.
		if (NODE_ENV === "development" && nodeEnvRaw !== "test") assertLocalOriginsForDevelopment(process.env);
		assertDocMasterKeys(process.env, false);
		return;
	}
	assertDocMasterKeys(process.env, true);
	for (const name of SERVER_REQUIRED) required(name);
	assertPublicOriginsForProduction(process.env);
  // Staff PII keys are checked in every environment, dev included: a missing key fails at boot with its reason.
  resolveStaffPiiKey("STAFF_PII_KEY", DEV_STAFF_PII_KEY);
  resolveStaffPiiKey("STAFF_PII_INDEX_KEY", DEV_STAFF_PII_INDEX_KEY);
	resolveAiAgentTokenSecret(process.env, false);
}

export const DEFAULT_SHUTDOWN_TIMEOUT_MS = 25_000;

/** Drain budget for graceful shutdown. Kept below compose.yaml stop_grace_period (30s) so the exit happens before SIGKILL. */
export function parseShutdownTimeout(raw: string | undefined): number {
	const value = raw?.trim();
	if (!value) return DEFAULT_SHUTDOWN_TIMEOUT_MS;
	if (!/^\d+$/.test(value) || Number(value) <= 0) {
		throw new Error(
			`SHUTDOWN_TIMEOUT_MS must be a positive integer number of milliseconds (got SHUTDOWN_TIMEOUT_MS=${value})`,
		);
	}
	return Number(value);
}

export const env = {
	get DATABASE_URL() {
		return required("DATABASE_URL");
	},
	get MIGRATE_DATABASE_URL() {
		return required("MIGRATE_DATABASE_URL");
	},
	get BETTER_AUTH_URL() {
		return required("BETTER_AUTH_URL");
	},
	get BETTER_AUTH_SECRET() {
		return required("BETTER_AUTH_SECRET");
	},
	/**
	 * Key of the parcel OTP hash (M4). A dedicated PARCEL_OTP_PEPPER wins; otherwise it is derived from BETTER_AUTH_SECRET
	 * with a purpose label, so the auth secret itself is never used raw for this purpose.
	 */
	get PARCEL_OTP_PEPPER(): string {
		const own = process.env.PARCEL_OTP_PEPPER?.trim();
		if (own) return own;
		return createHmac("sha256", required("BETTER_AUTH_SECRET")).update("gestiaph:parcel-otp-pepper:v1").digest("hex");
	},
	/**
	 * Key of the M36 signature OTP hash. A dedicated SIGNATURE_OTP_PEPPER wins; otherwise it is derived from
	 * BETTER_AUTH_SECRET with a purpose label, so the auth secret itself is never used raw for this purpose.
	 */
	get SIGNATURE_OTP_PEPPER(): string {
		const own = process.env.SIGNATURE_OTP_PEPPER?.trim();
		if (own) return own;
		return createHmac("sha256", required("BETTER_AUTH_SECRET")).update("gestiaph:signature-otp-pepper:v1").digest("hex");
	},
	/** Master key (base64, 32 bytes) that wraps the per-tenant visitor document keys. Read lazily; never stored in the DB. */
	get PORTERIA_DOC_MASTER_KEY(): string | undefined {
		return optional("PORTERIA_DOC_MASTER_KEY");
	},
	get PUBLIC_SITE_URL() {
		return required("PUBLIC_SITE_URL");
	},
	get PUBLIC_APP_URL() {
		return required("PUBLIC_APP_URL");
	},
	get GESTIAPH_VERSION() {
		return process.env.GESTIAPH_VERSION ?? "0.1.0";
	},
	/** Bearer token for GET /metrics. Unset means the endpoint answers 404 (no metrics exposed). */
	get METRICS_TOKEN(): string | undefined {
		return optional("METRICS_TOKEN");
	},
	get SEED_DEV_PASSWORD(): string | undefined {
		return process.env.SEED_DEV_PASSWORD;
	},
	/** LiveKit server URL and keys as a plain record; loadLiveKitConfig takes it as an injectable source (ADR-028). */
	get LIVEKIT() {
		return {
			LIVEKIT_URL: process.env.LIVEKIT_URL,
			LIVEKIT_SERVER_URL: process.env.LIVEKIT_SERVER_URL,
			LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY,
			LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET,
		};
	},
	/** Recording storage (S3-compatible, ADR-028 addendum). Read by loadRecordingS3Config. */
	get RECORDING_S3() {
		return {
			RECORDING_S3_ENDPOINT: process.env.RECORDING_S3_ENDPOINT,
			RECORDING_S3_BUCKET: process.env.RECORDING_S3_BUCKET,
			RECORDING_S3_REGION: process.env.RECORDING_S3_REGION,
			RECORDING_S3_ACCESS_KEY: process.env.RECORDING_S3_ACCESS_KEY,
			RECORDING_S3_SECRET_KEY: process.env.RECORDING_S3_SECRET_KEY,
		};
	},
	/** Web Push (VAPID). Empty = push off (the push routes answer 503). Keys are generated per environment, never committed. */
	get VAPID() {
		return {
			VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY,
			VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
			VAPID_SUBJECT: process.env.VAPID_SUBJECT,
		};
	},
	/** Wi-Fi de áreas comuns (M70 §5.2). La chave mestra só deriva a senha diária do convidado; nunca sai do servidor. */
	get WIFI() {
		return {
			WIFI_GUEST_MASTER_KEY: process.env.WIFI_GUEST_MASTER_KEY,
			WIFI_GUEST_MASTER_KEY_PREVIOUS: process.env.WIFI_GUEST_MASTER_KEY_PREVIOUS,
			WIFI_GUEST_MASTER_KEY_VERSION: parseGuestKeyVersion(
				process.env.WIFI_GUEST_MASTER_KEY_VERSION,
				DEFAULT_GUEST_KEY_VERSION,
				"WIFI_GUEST_MASTER_KEY_VERSION",
			),
			WIFI_GUEST_MASTER_KEY_PREVIOUS_VERSION: parseGuestKeyVersion(
				process.env.WIFI_GUEST_MASTER_KEY_PREVIOUS_VERSION,
				DEFAULT_GUEST_KEY_VERSION,
				"WIFI_GUEST_MASTER_KEY_PREVIOUS_VERSION",
			),
			RADIUS_NAS_SECRET_KEY: process.env.RADIUS_NAS_SECRET_KEY,
		};
	},
	/**
	 * Edge snapshots (GES-83, ADR-031). EDGE_SNAPSHOT_ALLOWED_HOSTS is a comma-separated list of exact hostnames that an
	 * https snapshot_ref may point at. No wildcards. Unset means no https snapshot_ref is accepted (fail closed).
	 */
	get EDGE_MEDIA() {
		return {
			EDGE_SNAPSHOT_ALLOWED_HOSTS: (process.env.EDGE_SNAPSHOT_ALLOWED_HOSTS ?? "")
				.split(",")
				.map((host) => host.trim().toLowerCase())
				.filter((host) => host.length > 0),
		};
	},
	/**
	 * Documentos (M16). DOCUMENT_STORAGE_DIR is the root of the filesystem storage adapter (tenant-scoped keys below it);
	 * production deployments point it at a mounted volume until the S3-compatible adapter lands (M16 D-1).
	 * DOCUMENT_URL_SECRET signs the short-lived download URLs; without it the key derives from BETTER_AUTH_SECRET.
	 * DOCUMENT_ESIGN_GATE_OPEN stays unset while G-LEGAL-ESIGN is open (signature requests answer 409).
	 */
	get DOCUMENTS() {
		return {
			DOCUMENT_STORAGE_DIR:
				process.env.DOCUMENT_STORAGE_DIR?.trim() ||
				join(tmpdir(), "gestiaph-documents"),
			DOCUMENT_URL_SECRET: process.env.DOCUMENT_URL_SECRET?.trim() || null,
			DOCUMENT_ESIGN_GATE_OPEN: process.env.DOCUMENT_ESIGN_GATE_OPEN === "true",
			/** S3-compatible backend (SeaweedFS in compose, ADR-028 addendum). Set DOCUMENT_S3_BUCKET to switch off the filesystem adapter. */
			DOCUMENT_S3_ENDPOINT: process.env.DOCUMENT_S3_ENDPOINT?.trim() || null,
			DOCUMENT_S3_BUCKET: process.env.DOCUMENT_S3_BUCKET?.trim() || null,
			DOCUMENT_S3_ACCESS_KEY:
				process.env.DOCUMENT_S3_ACCESS_KEY?.trim() || null,
			DOCUMENT_S3_SECRET_KEY:
				process.env.DOCUMENT_S3_SECRET_KEY?.trim() || null,
			DOCUMENT_S3_REGION: process.env.DOCUMENT_S3_REGION?.trim() || "us-east-1",
		};
	},
	/** M43 sealed vendor bids (CISO M3 §2): master key and rotation, read by procurement/vendor-bid-seal.ts. */
	get VENDOR_BID_SEAL() {
		return {
			VENDOR_BID_SEAL_KEY: process.env.VENDOR_BID_SEAL_KEY,
			VENDOR_BID_SEAL_KEY_VERSION: process.env.VENDOR_BID_SEAL_KEY_VERSION,
			VENDOR_BID_SEAL_RETIRED_KEYS: process.env.VENDOR_BID_SEAL_RETIRED_KEYS,
			VENDOR_BID_SEAL_ALLOW_DEV_KEY: process.env.VENDOR_BID_SEAL_ALLOW_DEV_KEY,
		};
	},
	/** HMAC secret of the M42 agent tokens. Read lazily; production refuses to boot without it (assertServerEnv). */
	get AI_AGENT_TOKEN_SECRET(): string {
		return resolveAiAgentTokenSecret();
	},
	/** Document-encryption master keys (F2: M3 portería, M72 workers). Validated at boot by assertDocMasterKeys. */
	get DOC_KEYS() {
		return {
			PORTERIA_DOC_MASTER_KEY: process.env.PORTERIA_DOC_MASTER_KEY,
			WORKER_DOC_MASTER_KEY: process.env.WORKER_DOC_MASTER_KEY,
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
	/** Base64 of the 32-byte key that encrypts staff personal data (M52, AES-GCM). Required; the dev key only when allowed. */
	get STAFF_PII_KEY(): string {
		return resolveStaffPiiKey("STAFF_PII_KEY", DEV_STAFF_PII_KEY);
	},
	/** Base64 of the 32-byte key of the blind index (M52). Separate from STAFF_PII_KEY, so rotating that one keeps the index. */
	get STAFF_PII_INDEX_KEY(): string {
		return resolveStaffPiiKey("STAFF_PII_INDEX_KEY", DEV_STAFF_PII_INDEX_KEY);
	},
	PORT: Number(process.env.PORT ?? 3000),
	get SHUTDOWN_TIMEOUT_MS(): number {
		return parseShutdownTimeout(process.env.SHUTDOWN_TIMEOUT_MS);
	},
	EMAIL_OUTBOX_FILE:
		process.env.EMAIL_OUTBOX_FILE ??
		join(tmpdir(), "gestiaph-email-outbox.jsonl"),
	TEST_DATABASE_URL: process.env.TEST_DATABASE_URL?.trim() ?? "",
	// Relay connection (gestiaph_relay: list 0091, tenant fetch/mark 0145). Optional: without it the relay cannot run.
	RELAY_DATABASE_URL: process.env.RELAY_DATABASE_URL?.trim() ?? "",
	/** Outbox relay loop (events/composition.ts). Off by default. Unhandled events are held unless
	 * OUTBOX_RELAY_UNHANDLED=publish explicitly discards them (see parseUnhandledMode). */
	get OUTBOX_RELAY() {
		const interval = Number(process.env.OUTBOX_RELAY_INTERVAL_MS ?? 5000);
		return {
			ENABLED: process.env.OUTBOX_RELAY_ENABLED === "true",
			UNHANDLED: process.env.OUTBOX_RELAY_UNHANDLED,
			INTERVAL_MS: Number.isInteger(interval) && interval >= 250 ? interval : 5000,
		};
	},
	TEST_RELAY_DATABASE_URL: process.env.TEST_RELAY_DATABASE_URL?.trim() ?? "",
	// Identity pool (gestiaph_auth; NOLOGIN until the operator sets its password). Required in production: auth fails
	// explicitly when missing and never falls back to DATABASE_URL.
	AUTH_DATABASE_URL: process.env.AUTH_DATABASE_URL?.trim() ?? "",
	TEST_AUTH_DATABASE_URL: process.env.TEST_AUTH_DATABASE_URL?.trim() ?? "",
	GMAIL_USER: process.env.GMAIL_USER?.trim() ?? "",
	GMAIL_APP_PASSWORD: process.env.GMAIL_APP_PASSWORD?.trim() ?? "",
	EMAIL_FROM: process.env.EMAIL_FROM?.trim() ?? "",
	WEB_ORIGIN,
	MARKETING_ORIGIN,
	GESTIAPH_E0_DEV_AUTH: DEV_AUTH,
	API_PUBLIC_URL: process.env.API_PUBLIC_URL ?? "",
	NODE_ENV,
	/** HMAC key for vehicle plates in move requests (M18). The clear plate is never stored. */
	get MOVE_PLATE_HMAC_KEY(): string | undefined {
		return optional("MOVE_PLATE_HMAC_KEY");
	},
	// Read per call, so tests can switch the gate. Off by default: while off, decision support answers gateClosed.
	get AI_DECISION_SUPPORT_ENABLED(): boolean {
		return process.env.AI_DECISION_SUPPORT_ENABLED?.trim() === "1";
	},
	// Raw value, read per call: the fail-closed classification (production needs "1" plus the tenant switch;
	// "0" blocks even in development/test) lives in compliance/personal-data-gate.ts.
	get REAL_PERSONAL_DATA_ENABLED(): string {
		return process.env.REAL_PERSONAL_DATA_ENABLED?.trim() ?? "";
	},
	// M43 opening gate (spec §8/§9, condition B). Raw values: the defaults live in opening-gate.ts, which the boot
	// cross-check and the route gate share.
	VENDOR_BID_OPENING_ENABLED: process.env.VENDOR_BID_OPENING_ENABLED?.trim() ?? "",
	VENDOR_BID_INTEGRITY_JOB_ENABLED: process.env.VENDOR_BID_INTEGRITY_JOB_ENABLED?.trim() ?? "",
} as const;
