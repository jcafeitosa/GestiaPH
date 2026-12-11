import { Buffer } from "node:buffer";

/**
 * SSO adapter for the agent runtime: turns a platform Better Auth session into a runtime identity.
 *
 * Security: fail closed. Any problem (missing config, unknown context, transport error, timeout, non-2xx, malformed
 * body, missing or inactive membership, unknown or ambiguous role, audit failure) resolves to null, and null must
 * never grant access. This module does not log, so credentials cannot leak through it.
 *
 * Inputs come from the incoming request headers:
 * - Cookie (browser session) or Authorization: Bearer (runtime token, audience "agent-runtime", short-lived).
 * - Exactly one of X-Coproperty-Id (copropiedad) or X-Management-Company-Id (administradora).
 * - Optional X-Active-Role. If absent, the lowest-privilege role in that context is used and recorded as defaulted.
 *
 * Contract with apps/api (read only, not changed here):
 * - GET {base}/api/auth/get-session returns `{ user: { id }, session }`, or `null` when there is no session.
 *   It is the revocation check: a revoked session returns null there.
 * - GET {base}/v1/session/memberships returns the session user's memberships. Each entry carries `status`; only
 *   "active" entries count here. See the PR description for the exact API changes still needed.
 */

export type SsoContextKind = "copropiedad" | "administradora";

export type SsoContext = {
  readonly kind: SsoContextKind;
  readonly id: string;
};

export type SsoRoleSelection = "chosen" | "defaulted";

/** Recorded for every granted resolution. Describes the choice that was made, not the credential value. */
export type SsoAuditRecord = {
  readonly userId: string;
  readonly context: SsoContext;
  readonly credential: "cookie" | "bearer";
  readonly role: string;
  readonly roleSelection: SsoRoleSelection;
  readonly candidateRoles: readonly string[];
  readonly resolvedAt: string;
};

export type SsoSession = {
  readonly userId: string;
  readonly context: SsoContext;
  readonly role: string;
  readonly audit: SsoAuditRecord;
};

export type SsoAuditSink = (record: SsoAuditRecord) => void | Promise<void>;

export type SsoFetch = (input: string, init: RequestInit) => Promise<Response>;

export type SsoConfig = {
  /** Origin of apps/api without a trailing slash. Null when not configured, which disables the adapter. */
  readonly baseUrl: string | null;
  readonly timeoutMs: number;
};

export const SSO_DEFAULT_TIMEOUT_MS = 3000;
const SSO_MAX_TIMEOUT_MS = 30_000;

/** Audience a runtime bearer token must carry. */
export const SSO_BEARER_AUDIENCE = "agent-runtime";
/** Longest lifetime accepted for a runtime bearer token (the API issues at most 15 minutes). */
export const SSO_BEARER_MAX_LIFETIME_S = 900;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Role privilege, lowest first. Proposed ordering: the code base defines no ranking, so this table is a proposal and
 * needs sign-off. A role missing from this table is unknown and denies the resolution.
 */
export const SSO_ROLE_RANK: Readonly<Record<string, number>> = {
  copropietario: 0,
  residente: 1,
  porteria: 2,
  staff: 3,
  platform_sales: 3,
  supervisor_seguridad: 4,
  platform_support: 4,
  consejero: 5,
  revisor_fiscal: 5,
  platform_finance: 5,
  platform_compliance: 5,
  secretario_consejo: 6,
  tesorero_consejo: 6,
  accountant: 6,
  presidente_consejo: 7,
  admin_ph: 8,
  director: 9,
  platform_operator: 10,
};

/**
 * Reads GESTIAPH_API_URL and GESTIAPH_SSO_TIMEOUT_MS. A missing or invalid URL yields `baseUrl: null`, so the adapter
 * denies everything. An invalid timeout falls back to the default. Plain http is accepted only for loopback hosts,
 * because the session cookie must not travel in clear text.
 */
export function readSsoConfig(env: Readonly<Record<string, string | undefined>>): SsoConfig {
  return {
    baseUrl: normalizeBaseUrl(env.GESTIAPH_API_URL),
    timeoutMs: parseTimeoutMs(env.GESTIAPH_SSO_TIMEOUT_MS),
  };
}

function normalizeBaseUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  const secure = url.protocol === "https:" || (url.protocol === "http:" && loopback);
  if (!secure || url.username || url.password || url.search || url.hash) return null;
  return url.origin;
}

function parseTimeoutMs(raw: string | undefined): number {
  const value = raw?.trim();
  if (!value || !/^\d+$/.test(value)) return SSO_DEFAULT_TIMEOUT_MS;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > SSO_MAX_TIMEOUT_MS) return SSO_DEFAULT_TIMEOUT_MS;
  return parsed;
}

export type ResolveSsoSessionOptions = {
  /** Defaults to readSsoConfig(process.env) when omitted. Injected in tests. */
  readonly config?: SsoConfig;
  /** Defaults to globalThis.fetch. Injected in tests. */
  readonly fetch?: SsoFetch;
  /** Receives the audit record of each granted resolution. If it throws or rejects, the resolution is denied. */
  readonly audit?: SsoAuditSink;
  /** Clock in milliseconds since epoch. Injected in tests. */
  readonly now?: () => number;
};

/** Forwarded credential. Only one kind is ever sent to the API. */
type Credential = { readonly kind: "cookie"; readonly header: string } | { readonly kind: "bearer"; readonly header: string };

type Membership = {
  readonly coproperty_id: string;
  readonly management_company_id: string;
  readonly roles: readonly string[];
  readonly status: string;
};

/**
 * Resolves the platform session for the request. Returns null unless every check passes: credential, audience (for
 * bearer), session validity, a single context that matches an active membership, a known role, and a recorded audit.
 */
export async function resolveSsoSession(headers: Headers, options: ResolveSsoSessionOptions = {}): Promise<SsoSession | null> {
  try {
    const config = options.config ?? readSsoConfig(process.env);
    const fetchImpl = options.fetch ?? globalThis.fetch;
    const now = options.now ?? Date.now;
    if (!config.baseUrl) return null;

    const credential = readCredential(headers, now());
    if (!credential) return null;

    const context = readContext(headers);
    if (!context) return null;

    const requestedRole = readRequestedRole(headers);
    if (requestedRole === undefined) return null;

    const requestHeaders = { accept: "application/json", [credential.kind === "cookie" ? "cookie" : "authorization"]: credential.header };

    const sessionBody = await getJson(fetchImpl, `${config.baseUrl}/api/auth/get-session`, requestHeaders, config.timeoutMs);
    const userId = readUserId(sessionBody);
    if (!userId) return null;

    const membershipsBody = await getJson(
      fetchImpl,
      `${config.baseUrl}/v1/session/memberships`,
      requestHeaders,
      config.timeoutMs,
    );
    const memberships = readMemberships(membershipsBody);
    if (!memberships) return null;

    const candidates = memberships.filter((m) => m.status === "active" && matchesContext(m, context));
    if (candidates.length === 0) return null;
    if (context.kind === "copropiedad" && candidates.length !== 1) return null;

    const candidateRoles = uniqueRoles(candidates);
    if (candidateRoles.length === 0) return null;
    if (!candidateRoles.every((role) => SSO_ROLE_RANK[role] !== undefined)) return null;

    let role: string;
    let roleSelection: SsoRoleSelection;
    if (requestedRole !== null) {
      // The client chose a role: it must be one the user holds in this context.
      if (!candidateRoles.includes(requestedRole)) return null;
      role = requestedRole;
      roleSelection = "chosen";
    } else {
      role = lowestPrivilegeRole(candidateRoles);
      roleSelection = "defaulted";
    }

    const audit: SsoAuditRecord = {
      userId,
      context,
      credential: credential.kind,
      role,
      roleSelection,
      candidateRoles,
      resolvedAt: new Date(now()).toISOString(),
    };
    if (options.audit) await options.audit(audit);

    return { userId, context, role, audit };
  } catch {
    // Any unexpected error (abort, network, bad JSON, audit failure) denies access. Nothing is logged here, since
    // the error may carry credential material.
    return null;
  }
}

/**
 * Bearer must be `Bearer <token>`. The token must carry audience "agent-runtime" and a lifetime of at most 15 minutes,
 * and must not be expired. This is a scope check, not signature verification: apps/api validates the token through
 * get-session, which also gives revocation.
 */
function readCredential(headers: Headers, nowMs: number): Credential | null {
  const authorization = headers.get("authorization");
  if (authorization !== null) {
    const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(authorization.trim());
    if (!match?.[1]) return null;
    const token = match[1];
    return hasRuntimeAudience(token, nowMs) ? { kind: "bearer", header: `Bearer ${token}` } : null;
  }
  const cookie = headers.get("cookie")?.trim();
  return cookie ? { kind: "cookie", header: cookie } : null;
}

function hasRuntimeAudience(token: string, nowMs: number): boolean {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return false;
  const claims = parseJsonObject(Buffer.from(parts[1], "base64url").toString("utf8"));
  if (!claims) return false;

  const aud = claims.aud;
  const audienceOk = typeof aud === "string" ? aud === SSO_BEARER_AUDIENCE : Array.isArray(aud) && aud.length > 0 && aud.every((v) => typeof v === "string") && aud.includes(SSO_BEARER_AUDIENCE);
  if (!audienceOk) return false;

  const exp = claims.exp;
  const iat = claims.iat;
  if (typeof exp !== "number" || typeof iat !== "number") return false;
  const nowS = Math.floor(nowMs / 1000);
  if (exp <= nowS) return false;
  const lifetime = exp - iat;
  if (lifetime <= 0 || lifetime > SSO_BEARER_MAX_LIFETIME_S) return false;
  if (typeof claims.nbf === "number" && claims.nbf > nowS) return false;
  return true;
}

/**
 * Exactly one of X-Coproperty-Id (copropiedad) or X-Management-Company-Id (administradora). Both or neither is denied.
 */
function readContext(headers: Headers): SsoContext | null {
  const coproperty = headers.get("x-coproperty-id")?.trim();
  const management = headers.get("x-management-company-id")?.trim();
  if (coproperty !== undefined && management !== undefined) return null;
  if (coproperty !== undefined) return UUID_PATTERN.test(coproperty) ? { kind: "copropiedad", id: coproperty.toLowerCase() } : null;
  if (management !== undefined) return UUID_PATTERN.test(management) ? { kind: "administradora", id: management.toLowerCase() } : null;
  return null;
}

/** Undefined when the header is invalid, null when absent (default applies), otherwise the requested role. */
function readRequestedRole(headers: Headers): string | null | undefined {
  const raw = headers.get("x-active-role");
  if (raw === null) return null;
  const value = raw.trim();
  if (!/^[a-z_]+$/.test(value) || SSO_ROLE_RANK[value] === undefined) return undefined;
  return value;
}

function matchesContext(membership: Membership, context: SsoContext): boolean {
  if (context.kind === "copropiedad") return membership.coproperty_id.toLowerCase() === context.id;
  return membership.management_company_id.toLowerCase() === context.id;
}

function uniqueRoles(memberships: readonly Membership[]): string[] {
  const roles = new Set<string>();
  for (const m of memberships) for (const role of m.roles) roles.add(role);
  return [...roles];
}

function lowestPrivilegeRole(roles: readonly string[]): string {
  let lowest = roles[0] ?? "";
  for (const role of roles) {
    if ((SSO_ROLE_RANK[role] ?? Number.POSITIVE_INFINITY) < (SSO_ROLE_RANK[lowest] ?? Number.POSITIVE_INFINITY)) lowest = role;
  }
  return lowest;
}

/** GET with a timeout. Returns the parsed body on 2xx, otherwise throws, which the caller turns into null. */
async function getJson(
  fetchImpl: SsoFetch,
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<unknown> {
  const response = await fetchImpl(url, {
    method: "GET",
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error("sso_upstream_status");
  return response.json();
}

function readUserId(body: unknown): string | null {
  if (!isRecord(body)) return null;
  const user = body.user;
  if (!isRecord(user) || !isRecord(body.session)) return null;
  return nonEmptyString(user.id);
}

/** Every entry must be well-formed. One malformed entry denies the whole resolution. */
function readMemberships(body: unknown): Membership[] | null {
  if (!isRecord(body) || !Array.isArray(body.memberships)) return null;
  const result: Membership[] = [];
  for (const entry of body.memberships) {
    if (!isRecord(entry)) return null;
    const coproperty = nonEmptyString(entry.coproperty_id);
    const management = nonEmptyString(entry.management_company_id);
    const status = nonEmptyString(entry.status);
    if (!coproperty || !management || !status) return null;
    if (!Array.isArray(entry.roles)) return null;
    const roles: string[] = [];
    for (const role of entry.roles) {
      const value = nonEmptyString(role);
      if (!value) return null;
      roles.push(value);
    }
    result.push({ coproperty_id: coproperty, management_company_id: management, roles, status });
  }
  return result;
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
