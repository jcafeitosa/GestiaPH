// Per-instance fixed-window rate limit for anonymous routes (RF-055, #339): routes that need no
// credentials (public forms and portal, edge announce, MCP/OAuth discovery, machine webhooks). Better Auth already limits /api/auth/*, and the vendor portal and pilot-lead
// handler keep their stricter database quotas; this limiter is the generic first line in front of
// every anonymous route, counted by client IP.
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
 * Stable bucket identity for the client IP, hashed so raw addresses are not kept in bucket keys.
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

/** Bucket key for one request: the anonymous route bucket plus the hashed client identity. */
export function anonymousRateLimitKey(request: Request, bucket: AnonymousBucket): string {
  return `${bucket.name}:${clientIdentity(request)}`;
}

/** Outcome of one admission check. `retryAfterSeconds` is set only when the request is refused. */
export type QuotaDecision = { allowed: boolean; retryAfterSeconds: number; remaining: number };

export type AnonymousRateLimiter = {
  consume: (key: string, limit: RateLimitSpec) => QuotaDecision;
};

type BucketEntry = { windowStart: number; windowMs: number; count: number };

/** Expired buckets are swept once the map grows past this size, so idle keys cannot grow it without bound. */
const SWEEP_AT = 4096;

/**
 * In-memory fixed-window limiter. One instance per app process: with several API instances each
 * admits its own quota, so the nginx `limit_req` zone in front of /v1 is the cross-instance bound
 * and this limiter is the per-instance first line (and the bound when the API is reached directly).
 * The window starts at its bucket's first request and does not slide. `now` is injectable for tests.
 */
export function createAnonymousRateLimiter(now: () => number = Date.now): AnonymousRateLimiter {
  const buckets = new Map<string, BucketEntry>();
  return {
    consume(key, limit) {
      const t = now();
      if (buckets.size > SWEEP_AT) {
        for (const [k, entry] of buckets) {
          if (t >= entry.windowStart + entry.windowMs) buckets.delete(k);
        }
      }
      const entry = buckets.get(key);
      if (!entry || t >= entry.windowStart + entry.windowMs) {
        buckets.set(key, { windowStart: t, windowMs: limit.windowMs, count: 1 });
        return { allowed: true, retryAfterSeconds: 0, remaining: limit.max - 1 };
      }
      if (entry.count >= limit.max) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((entry.windowStart + entry.windowMs - t) / 1000)),
          remaining: 0,
        };
      }
      entry.count += 1;
      return { allowed: true, retryAfterSeconds: 0, remaining: limit.max - entry.count };
    },
  };
}