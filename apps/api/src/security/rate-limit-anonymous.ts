// Fixed-window quota for anonymous routes (RF-055, #339): routes that need no credentials (public forms and
// portal, edge announce, MCP/OAuth discovery, machine webhooks). The counter is the shared DB quota in
// public-rate-limit.ts, so every API instance sees one count per client. Better Auth already limits /api/auth/*,
// and the vendor portal and pilot-lead handler keep their stricter database quotas. This module only classifies
// routes and builds keys; app.ts performs the admission check.
import { createHash } from "node:crypto";

/** Window quota for one bucket. `max` requests are admitted per `windowMs`, counted per client IP. */
export type RateLimitSpec = { max: number; windowMs: number };

/** Browser-facing anonymous routes: public forms, vendor lookup/submit, edge announce, MCP/OAuth discovery. */
export const ANONYMOUS_INTERACTIVE_LIMIT: RateLimitSpec = { max: 120, windowMs: 60_000 };
/** Machine-to-machine anonymous routes: signed webhooks, public document grants. */
export const ANONYMOUS_MACHINE_LIMIT: RateLimitSpec = { max: 300, windowMs: 60_000 };

/** The bucket a request counts against, and the quota for that bucket. */
export type AnonymousBucket = { name: string; limit: RateLimitSpec };

/**
 * Classifies a request path/method as anonymous (no credentials) or null when the route is
 * authenticated or trivial (health, docs, metadata). OPTIONS preflight and HEAD carry no work and
 * are never counted. Authenticated /v1 routes are not this limiter's concern.
 */
export function anonymousBucket(pathname: string, method: string): AnonymousBucket | null {
  const m = method.toUpperCase();
  if (m === "OPTIONS" || m === "HEAD") return null;
  if (pathname === "/v1/public/pilot-leads" && m === "POST") {
    return { name: "pilot-lead", limit: ANONYMOUS_INTERACTIVE_LIMIT };
  }
  if (pathname === "/v1/public/vendor-bids/lookup" && m === "GET") {
    return { name: "vendor-bids", limit: ANONYMOUS_INTERACTIVE_LIMIT };
  }
  if (pathname === "/v1/public/vendor-bids/submit" && m === "POST") {
    return { name: "vendor-bids", limit: ANONYMOUS_INTERACTIVE_LIMIT };
  }
  if (pathname === "/v1/edge/announce" && m === "POST") {
    return { name: "edge-announce", limit: ANONYMOUS_INTERACTIVE_LIMIT };
  }
  if (pathname === "/v1/edge/announce/status" && m === "GET") {
    return { name: "edge-announce", limit: ANONYMOUS_INTERACTIVE_LIMIT };
  }
  if (pathname === "/v1/webhooks/wompi" && m === "POST") {
    return { name: "wompi-webhook", limit: ANONYMOUS_MACHINE_LIMIT };
  }
  if (pathname === "/v1/livekit/webhook" && m === "POST") {
    return { name: "livekit-webhook", limit: ANONYMOUS_MACHINE_LIMIT };
  }
  // /v1/internal/* is secret-authenticated machine traffic (e.g. FreeRADIUS calling from one host
  // for every Wi-Fi login), so a per-IP app quota would 429 legitimate bursts; the nginx zone
  // still limits it at the edge.
  if (pathname === "/v1/agents/mcp" || pathname === "/v1/integrations/openbot/mcp") {
    // Only the POST discovery calls are public; the GET event-stream routes are tenant-authenticated.
    if (m === "POST") return { name: "mcp-discovery", limit: ANONYMOUS_INTERACTIVE_LIMIT };
    return null;
  }
  if (/^\/v1\/(agents|integrations\/openbot)\/oauth\//.test(pathname) && (m === "POST")) {
    return { name: "oauth-discovery", limit: ANONYMOUS_INTERACTIVE_LIMIT };
  }
  if (pathname === "/v1/payments/wompi/merchant-config" && m === "GET") {
    return { name: "wompi-merchant-config", limit: ANONYMOUS_MACHINE_LIMIT };
  }
  if (pathname.startsWith("/v1/documents/files/") && m === "GET") {
    return { name: "document-file-grant", limit: ANONYMOUS_MACHINE_LIMIT };
  }
  return null;
}

/**
 * Stable bucket identity for the client IP, hashed so raw addresses are not kept in quota keys.
 * The web nginx overwrites X-Real-IP with the peer address, so only that header counts (the
 * same rule as clientIp in tenant/audit.ts); X-Forwarded-For is client-controlled and ignored.
 * Requests with no such header share one strict "no-ip" bucket.
 */
export function clientIdentity(request: Request): string {
  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    "no-ip";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

/**
 * Quota key for one request. The `anon:` prefix keeps these rows apart from the vendor portal's keys and from
 * Better Auth's keys in the shared rate_limit table.
 */
export function anonymousRateLimitKey(request: Request, bucket: AnonymousBucket): string {
  return `anon:${bucket.name}:${clientIdentity(request)}`;
}

/** Admission check for one quota key: true admits the request, false refuses it. */
export type AnonymousRateLimiter = {
  consume: (key: string, limit: RateLimitSpec) => Promise<boolean>;
};
