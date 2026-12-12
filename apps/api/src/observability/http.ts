/**
 * HTTP telemetry for the API (G-OBS-DASHBOARD, PLAT-22): per-route RED aggregates, one redacted
 * JSON access-log line per request, and a token-gated Prometheus endpoint.
 *
 * Labels use the route template (`/v1/platform/coproperties/:id`), never the raw URL. Unmatched
 * requests are labelled `(unmatched)`, so a path that carries personal data never becomes a label.
 * Access-log fields are fixed: no query string, no client IP, no user id, no headers or bodies.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { redactForLog } from "./redact.ts";
import { RedMetrics, type RouteStats } from "./red-metrics.ts";

export const httpRed = new RedMetrics();

const METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

export function routeLabel(route: string | undefined, status: number): string {
  if (status === 404 || !route || !route.startsWith("/") || route.includes("@")) return "(unmatched)";
  return route;
}

export type AccessLogFields = {
  method: string;
  route: string;
  status: number;
  durationMs: number;
  requestId: string;
};

/** One JSON line per request. Fields are fixed; the redactor is a second layer on top of that. */
export function accessLogLine(fields: AccessLogFields, now: Date = new Date()): string {
  const entry = {
    ts: now.toISOString(),
    level: fields.status >= 500 ? "error" : "info",
    msg: "http_request",
    method: METHODS.has(fields.method) ? fields.method : "OTHER",
    route: fields.route,
    status: fields.status,
    duration_ms: Math.round(fields.durationMs * 10) / 10,
    request_id: fields.requestId,
  };
  return JSON.stringify(redactForLog(entry));
}

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/"/g, '\\"');
}

/** Prometheus text exposition (version 0.0.4). The duration is a sum and a max, not a histogram. */
export function toPrometheusText(stats: RouteStats[]): string {
  const lines: string[] = [
    "# HELP gestiaph_http_requests_total Requests served, by route template.",
    "# TYPE gestiaph_http_requests_total counter",
  ];
  for (const s of stats) lines.push(`gestiaph_http_requests_total{route="${escapeLabel(s.route)}"} ${s.requests}`);
  lines.push("# HELP gestiaph_http_errors_total Requests answered with 5xx, by route template.");
  lines.push("# TYPE gestiaph_http_errors_total counter");
  for (const s of stats) lines.push(`gestiaph_http_errors_total{route="${escapeLabel(s.route)}"} ${s.errors}`);
  lines.push("# HELP gestiaph_http_request_duration_ms_sum Total request time in milliseconds, by route template.");
  lines.push("# TYPE gestiaph_http_request_duration_ms_sum counter");
  for (const s of stats) {
    lines.push(`gestiaph_http_request_duration_ms_sum{route="${escapeLabel(s.route)}"} ${s.durationMsTotal}`);
  }
  lines.push("# HELP gestiaph_http_request_duration_ms_max Slowest request in milliseconds, by route template.");
  lines.push("# TYPE gestiaph_http_request_duration_ms_max gauge");
  for (const s of stats) {
    lines.push(`gestiaph_http_request_duration_ms_max{route="${escapeLabel(s.route)}"} ${s.durationMsMax}`);
  }
  return `${lines.join("\n")}\n`;
}

/** Constant-time check of `Authorization: Bearer <token>`. No token configured means no access. */
export const METRICS_TOKEN_MIN_LENGTH = 32;

export function metricsAuthorized(header: string | null | undefined, token: string | undefined): boolean {
  if (!token || token.length < METRICS_TOKEN_MIN_LENGTH || !header?.startsWith("Bearer ")) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(header.slice("Bearer ".length)), digest(token));
}

const startedAt = new WeakMap<Request, number>();

export function markRequestStart(request: Request): void {
  startedAt.set(request, performance.now());
}

/** Records RED and returns the access-log line for the request that just finished. */
export function recordRequest(
  request: Request,
  route: string | undefined,
  status: number,
  requestId: string,
): string {
  const start = startedAt.get(request) ?? performance.now();
  startedAt.delete(request);
  const durationMs = performance.now() - start;
  const label = routeLabel(route, status);
  httpRed.record(label, status, durationMs);
  return accessLogLine({ method: request.method, route: label, status, durationMs, requestId });
}

const requestIds = new WeakMap<Request, string>();

/** The id assigned once per request (see `assignRequestId`). Falls back to a fresh id for a request never assigned. */
export function requestIdOf(request: Request): string {
  return requestIds.get(request) ?? requestIdFrom(request.headers.get("x-request-id"));
}

/** Assigns the request id at the start of the request, so logs, error bodies and the response header share it. */
export function assignRequestId(request: Request): string {
  const id = requestIdFrom(request.headers.get("x-request-id"));
  requestIds.set(request, id);
  return id;
}

/** Client request ids are accepted only when they are short and plain; anything else gets a fresh UUID. */
export function requestIdFrom(header: string | null | undefined): string {
  if (header && /^[A-Za-z0-9-]{8,64}$/.test(header)) return header;
  return crypto.randomUUID();
}
