/**
 * Typed client for the GestiaPH API used by the agent runtime.
 *
 * - Every request names one organization (coproperty) id explicitly. It is sent as the
 *   `X-Coproperty-Id` header, the tenant header the API checks (apps/api/src/tenant/guard.ts).
 * - The user token is sent as `Authorization: Bearer`. It is never logged or put in errors.
 * - Each request has a timeout (AbortSignal.timeout).
 * - Retries apply only to idempotent methods (GET, HEAD, PUT, DELETE). POST is never retried.
 * - The base URL is an origin. Paths must be relative, so the token cannot be sent elsewhere.
 */

const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TENANT_HEADER = "X-Coproperty-Id";
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_IDEMPOTENT_ATTEMPTS = 3;
const DEFAULT_RETRY_DELAY_MS = 200;
const IDEMPOTENT_METHODS: ReadonlySet<HttpMethod> = new Set(["GET", "HEAD", "PUT", "DELETE"]);
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([502, 503, 504]);

export type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ApiErrorCode = "timeout" | "network_error" | "invalid_json" | "http_error" | string;

export class GestiaPHApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = "GestiaPHApiError";
    this.status = status;
    this.code = code;
  }
}

export interface GestiaPHApiClientOptions {
  /** API origin, for example https://api.example.co. Must not include a path. */
  baseUrl: string;
  /** User token sent as a Bearer credential. */
  token: string;
  /** Injected for tests. Defaults to the global fetch. */
  fetch?: typeof fetch;
  timeoutMs?: number;
  maxIdempotentAttempts?: number;
  retryDelayMs?: number;
}

export interface ApiRequest {
  /** Organization (coproperty) id. Required on every call; there is no default. */
  organizationId: string;
  method: HttpMethod;
  /** Relative path such as /v1/... Absolute URLs and protocol-relative paths are rejected. */
  path: string;
  body?: unknown;
}

export interface GestiaPHApiClient {
  request<T = unknown>(request: ApiRequest): Promise<T>;
}

/** Same rule as the API (apps/api/src/tenant/auth-dev.ts): the header must be a UUID v4. */
export function isOrganizationId(value: unknown): value is string {
  return typeof value === "string" && UUID_V4_PATTERN.test(value);
}

function normalizeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("baseUrl must use http or https");
  }
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
    throw new Error("baseUrl must be an origin without path, query or fragment");
  }
  return url;
}

function resolveRequestUrl(base: URL, path: string): URL {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    throw new Error("path must be a relative path starting with a single /");
  }
  const url = new URL(path, base.origin);
  if (url.origin !== base.origin) {
    throw new Error("path resolved to another origin");
  }
  return url;
}

/** Only short identifiers reach an error. Free text from a response body never does. */
const SAFE_ERROR_CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

function safeErrorCode(candidate: unknown, status: number): ApiErrorCode {
  if (typeof candidate === "string" && SAFE_ERROR_CODE_PATTERN.test(candidate)) return candidate;
  return `http_${status}`;
}

function errorCodeFrom(body: unknown, status: number): ApiErrorCode {
  if (typeof body === "object" && body !== null && "error" in body) {
    const error = (body as { error: unknown }).error;
    if (typeof error === "object" && error !== null && "code" in error) {
      return safeErrorCode((error as { code: unknown }).code, status);
    }
    return safeErrorCode(error, status);
  }
  return `http_${status}`;
}

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

export function createGestiaPHApiClient(options: GestiaPHApiClientOptions): GestiaPHApiClient {
  const base = normalizeBaseUrl(options.baseUrl);
  if (options.token.length === 0 || /\s/.test(options.token)) {
    throw new Error("token must be a non-empty value without whitespace");
  }

  const fetchImpl = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxIdempotentAttempts = options.maxIdempotentAttempts ?? DEFAULT_MAX_IDEMPOTENT_ATTEMPTS;
  const retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  async function attemptOnce(request: ApiRequest, url: URL): Promise<Response> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${options.token}`,
      [TENANT_HEADER]: request.organizationId,
    };
    const init: RequestInit = {
      method: request.method,
      headers,
      signal: AbortSignal.timeout(timeoutMs),
      // Never follow redirects: the organization header must not reach another host.
      redirect: "error",
    };
    if (request.body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(request.body);
    }
    return fetchImpl(url, init);
  }

  return {
    async request<T>(request: ApiRequest): Promise<T> {
      if (!isOrganizationId(request.organizationId)) {
        throw new Error("organizationId must be a UUID v4");
      }
      const url = resolveRequestUrl(base, request.path);
      const idempotent = IDEMPOTENT_METHODS.has(request.method);
      const maxAttempts = idempotent ? maxIdempotentAttempts : 1;

      for (let attempt = 1; ; attempt += 1) {
        let response: Response;
        try {
          response = await attemptOnce(request, url);
        } catch (error) {
          const name = error instanceof Error ? error.name : "";
          // A timeout is deliberately not retried: the server may still be processing,
          // and retrying would stack load on a slow API.
          if (name === "TimeoutError" || name === "AbortError") {
            throw new GestiaPHApiError(0, "timeout", `request ${request.method} timed out`);
          }
          if (attempt < maxAttempts) {
            await sleep(retryDelayMs * attempt);
            continue;
          }
          throw new GestiaPHApiError(0, "network_error", `request ${request.method} failed to reach the API`);
        }

        if (response.status >= 300 && response.status < 400) {
          await response.body?.cancel().catch(() => undefined);
          throw new GestiaPHApiError(response.status, "redirect_not_allowed", "API responded with a redirect, which is not followed");
        }

        if (RETRYABLE_STATUS.has(response.status) && attempt < maxAttempts) {
          await response.body?.cancel().catch(() => undefined);
          await sleep(retryDelayMs * attempt);
          continue;
        }

        if (!response.ok) {
          const body = await response.json().catch(() => undefined);
          const code = errorCodeFrom(body, response.status);
          throw new GestiaPHApiError(response.status, code, `request ${request.method} failed with HTTP ${response.status}`);
        }

        if (response.status === 204) return undefined as T;

        try {
          return (await response.json()) as T;
        } catch {
          throw new GestiaPHApiError(response.status, "invalid_json", "response body is not valid JSON");
        }
      }
    },
  };
}
