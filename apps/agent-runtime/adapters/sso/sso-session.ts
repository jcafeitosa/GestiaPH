/**
 * SSO adapter for the agent runtime: turns a platform Better Auth session into a runtime identity.
 *
 * Security: fail closed. Any problem (missing config, transport error, timeout, non-2xx, malformed body, missing
 * membership for the requested organization, ambiguous role) resolves to null, and null must never grant access.
 * This module does not log, so credentials cannot leak through it.
 *
 * Contract with apps/api (read only, not changed here):
 * - GET {base}/api/auth/get-session returns `{ user: { id }, session }`, or `null` when there is no session.
 * - GET {base}/v1/session/memberships returns `{ memberships: [{ coproperty_id, roles, ... }] }` for that session.
 *   The tenant scope is the coproperty (X-Coproperty-Id), so `organizationId` here is a coproperty id.
 */

export type SsoSession = {
  readonly userId: string;
  readonly organizationId: string;
  readonly role: string;
};

/** Credentials taken from the incoming request. At least one must be present. */
export type SsoCredential = {
  /** Raw `Cookie` header value, for example `gestiaph.session_token=...`. */
  readonly cookie?: string;
  /** Token without the `Bearer ` prefix. */
  readonly bearer?: string;
};

export type SsoFetch = (input: string, init: RequestInit) => Promise<Response>;

export type SsoConfig = {
  /** Origin of apps/api without a trailing slash. Null when not configured, which disables the adapter. */
  readonly baseUrl: string | null;
  readonly timeoutMs: number;
};

export const SSO_DEFAULT_TIMEOUT_MS = 3000;
const SSO_MAX_TIMEOUT_MS = 30_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
};

/**
 * Resolves the platform session behind `credential` for the coproperty `organizationId`.
 * Returns null unless the session is valid and the user holds exactly one role in that coproperty.
 */
export async function resolveSsoSession(
  credential: SsoCredential,
  organizationId: string,
  options: ResolveSsoSessionOptions = {},
): Promise<SsoSession | null> {
  try {
    const config = options.config ?? readSsoConfig(process.env);
    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (!config.baseUrl) return null;
    if (!UUID_PATTERN.test(organizationId)) return null;

    const headers = buildHeaders(credential);
    if (!headers) return null;

    const sessionBody = await getJson(fetchImpl, `${config.baseUrl}/api/auth/get-session`, headers, config.timeoutMs);
    const userId = readUserId(sessionBody);
    if (!userId) return null;

    const membershipsBody = await getJson(
      fetchImpl,
      `${config.baseUrl}/v1/session/memberships`,
      headers,
      config.timeoutMs,
    );
    const role = readSingleRoleFor(membershipsBody, organizationId);
    if (!role) return null;

    return { userId, organizationId: organizationId.toLowerCase(), role };
  } catch {
    // Any unexpected error (abort, network, bad JSON) denies access. The cause is not logged, since it may carry data.
    return null;
  }
}

function buildHeaders(credential: SsoCredential): Record<string, string> | null {
  const headers: Record<string, string> = { accept: "application/json" };
  const cookie = credential.cookie?.trim();
  const bearer = credential.bearer?.trim();
  if (cookie) headers.cookie = cookie;
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  return cookie || bearer ? headers : null;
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

function readSingleRoleFor(body: unknown, organizationId: string): string | null {
  if (!isRecord(body) || !Array.isArray(body.memberships)) return null;
  const target = organizationId.toLowerCase();
  const matches = body.memberships.filter(
    (entry): entry is Record<string, unknown> =>
      isRecord(entry) && typeof entry.coproperty_id === "string" && entry.coproperty_id.toLowerCase() === target,
  );
  // Exactly one membership for the coproperty. Zero or duplicates are denied.
  const membership = matches[0];
  if (matches.length !== 1 || !membership) return null;
  const roles = membership.roles;
  // Exactly one role. Several roles have no defined precedence yet, so they are denied rather than guessed.
  if (!Array.isArray(roles) || roles.length !== 1) return null;
  return nonEmptyString(roles[0]);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
