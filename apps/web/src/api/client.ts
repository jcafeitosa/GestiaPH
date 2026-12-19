import { getActiveCopropertyId } from "../auth/active-coproperty.ts";
import { esCO } from "../locales/es-CO.ts";
import type { z } from "zod";
import { devAuthHeaders } from "./dev-session.ts";
import { DEV_AUTH_BYPASS } from "../auth/dev-auth.ts";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;
  /** Full parsed JSON error body, when the server sent JSON. */
  readonly details?: unknown;

  constructor(status: number, code?: string, details?: unknown, requestId?: string) {
    super(code ?? `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = validRequestId(requestId);
  }
}

class NetworkError extends TypeError {
  constructor(readonly offline: boolean) {
    super("network_error");
    this.name = "NetworkError";
  }
}

/**
 * The API answered 2xx with a body that does not match the contract the page was built against.
 * Carries only the route and the failing paths, never the values, so it is safe to log.
 */
export class InvalidResponseError extends Error {
  readonly path: string;
  readonly issues: readonly string[];

  constructor(path: string, issues: readonly string[]) {
    super("invalid_response");
    this.name = "InvalidResponseError";
    this.path = path;
    this.issues = issues;
  }
}

/** TanStack Query retry policy: no retry for 4xx or 501, nor for a contract mismatch; up to two retries otherwise. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof InvalidResponseError) return false;
  if (error instanceof ApiError && (error.status < 500 || error.status === 501)) return false;
  return failureCount < 2;
}

let unauthorizedHandler: (() => void) | undefined;

/** Registered once by the session shell; runs on every 401 before the error is thrown. */
export function setUnauthorizedHandler(fn: () => void): void {
  unauthorizedHandler = fn;
}

/** Puts the handler back to its initial state (none). Tests use it so a handler does not outlive its test. */
export function clearUnauthorizedHandler(): void {
  unauthorizedHandler = undefined;
}

/**
 * Headers shared by every API request. DEV_AUTH_BYPASS is a build-time constant
 * (import.meta.env.DEV in dev-auth.ts), so a production build folds this to {}
 * and never sends the dev identity header.
 */
function requestHeaders() {
  const copropertyId = getActiveCopropertyId();
  return {
    ...(DEV_AUTH_BYPASS ? devAuthHeaders() : {}),
    ...(copropertyId ? { "X-Coproperty-Id": copropertyId } : {}),
  };
}

export type CallOptions = {
  /** Skip the global 401 handler for this call; the ApiError is still thrown. */
  skipUnauthorizedHandler?: boolean;
  /** Extra request headers, e.g. `Idempotency-Key`. */
  headers?: Record<string, string>;
};

// Better Auth session cookie is sent automatically (same origin, see nginx /api/auth/).
async function request<T>(
  path: string,
  init: RequestInit & { headers?: Record<string, string> },
  options: CallOptions = {},
  onSuccessfulResponse?: (response: Response) => T | Promise<T>,
): Promise<T> {
  const headers = { Accept: "application/json", ...requestHeaders(), ...init.headers, ...options.headers };
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch (error) {
    if (error instanceof TypeError) throw new NetworkError(globalThis.navigator?.onLine === false);
    throw error;
  }
  if (!res.ok) {
    if (res.status === 401 && !options.skipUnauthorizedHandler) unauthorizedHandler?.();
    const body = await readErrorBody(res);
    const requestId = validRequestId(res.headers.get("x-request-id")) ?? requestIdOf(body);
    throw new ApiError(res.status, errorCodeOf(body), body, requestId);
  }
  if (onSuccessfulResponse) return onSuccessfulResponse(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

async function readErrorBody(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    // Non-JSON error bodies fall back to the status message.
    return undefined;
  }
}

function validRequestId(value: unknown): string | undefined {
  return typeof value === "string" && /^[A-Za-z0-9-]{8,64}$/.test(value) ? value : undefined;
}

function requestIdOf(body: unknown): string | undefined {
  return body && typeof body === "object" && "request_id" in body
    ? validRequestId(body.request_id)
    : undefined;
}

function errorCodeOf(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return undefined;
}

/**
 * GET validated at the boundary against a `@gestiaph/contracts` schema. A body that does not match
 * is logged (route and paths only) and surfaces as `InvalidResponseError`, so the page shows an
 * error state instead of rendering malformed data.
 */
export async function apiGetParsed<S extends z.ZodType>(
  path: string,
  schema: S,
  options?: CallOptions,
): Promise<z.output<S>> {
  const raw = await apiGet<unknown>(path, options);
  const result = schema.safeParse(raw);
  if (result.success) return result.data;
  const issues = result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.code}`);
  const route = path.split("?")[0] ?? "";
  // Constant format string: the route is passed as an argument, never interpolated into the format.
  console.error("[api] respuesta inválida de %s", route, issues);
  throw new InvalidResponseError(route, issues);
}

export function apiGet<T = unknown>(path: string, options?: CallOptions): Promise<T> {
  return request<T>(path, { method: "GET" }, options);
}

/** GET that returns the raw Response (for file downloads). Throws ApiError like the JSON helpers. */
export async function apiGetRaw(path: string, options: CallOptions = {}): Promise<Response> {
  const res = await fetch(path, { headers: { Accept: "*/*", ...requestHeaders(), ...options.headers } });
  if (!res.ok) {
    if (res.status === 401 && !options.skipUnauthorizedHandler) unauthorizedHandler?.();
    const body = await readErrorBody(res);
    throw new ApiError(res.status, errorCodeOf(body), body);
  }
  return res;
}

function postInit(body?: unknown): RequestInit & { headers: Record<string, string> } {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

export function apiPost<T = unknown>(path: string, body?: unknown, options?: CallOptions): Promise<T> {
  return request<T>(path, postInit(body), options);
}

/** POST that returns the successful HTTP response without decoding its body; non-2xx still throws ApiError. */
export function apiPostRaw(path: string, body?: unknown, options?: CallOptions): Promise<Response> {
  return request<Response>(path, postInit(body), options, (response) => response);
}

export function apiPut<T = unknown>(path: string, body?: unknown, options?: CallOptions): Promise<T> {
  return request<T>(
    path,
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    options,
  );
}

export function apiPatch<T = unknown>(path: string, body?: unknown, options?: CallOptions): Promise<T> {
  return request<T>(
    path,
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    options,
  );
}

/** JSON POST with per-request headers, such as Idempotency-Key on creates that move money. */
export function apiPostJson<T = unknown>(path: string, body: unknown, headers: Record<string, string>, options?: CallOptions): Promise<T> {
  return request<T>(
    path,
    { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) },
    options,
  );
}

export function apiDelete<T = unknown>(path: string, options?: CallOptions): Promise<T> {
  return request<T>(path, { method: "DELETE" }, options);
}

/**
 * multipart/form-data POST. No Content-Type is set here: the browser adds the boundary itself.
 * `headers` carries per-request headers such as Idempotency-Key.
 */
export function apiPostForm<T = unknown>(
  path: string,
  body: FormData,
  headers?: Record<string, string>,
  options?: CallOptions,
): Promise<T> {
  return request<T>(path, { method: "POST", body, headers }, options);
}

export function apiPostText<T = unknown>(path: string, text: string, contentType: string, options?: CallOptions): Promise<T> {
  return request<T>(path, { method: "POST", headers: { "content-type": contentType }, body: text }, options);
}

/** POST a binary file body (for example an .xlsx workbook) with its own Content-Type. */
export function apiPostBlob<T = unknown>(path: string, blob: Blob, contentType: string, options?: CallOptions): Promise<T> {
  return request<T>(path, { method: "POST", headers: { "content-type": contentType }, body: blob }, options);
}

/** User-facing es-CO message for any thrown value. Server text is never shown. */
export function errorMessage(err: unknown): string {
  if (err instanceof NetworkError) return err.offline ? esCO.errors.offline : esCO.errors.network;
  if (!(err instanceof ApiError)) return esCO.common.genericError;
  const codes: Record<string, string> = esCO.errors.codes;
  const statuses: Record<number, string> = esCO.errors.status;
  if (err.code && Object.hasOwn(codes, err.code)) return codes[err.code];
  if (Object.hasOwn(statuses, err.status)) return statuses[err.status];
  if (err.status >= 500 && err.status < 600) return esCO.errors.server;
  return esCO.common.genericError;
}

/** A reference code is shown when the error message is generic. */
export function errorReference(error: unknown, message = errorMessage(error)): string | undefined {
  if (error instanceof ApiError && (message === esCO.common.genericError || message === esCO.errors.server)) {
    return error.requestId;
  }
  return undefined;
}
