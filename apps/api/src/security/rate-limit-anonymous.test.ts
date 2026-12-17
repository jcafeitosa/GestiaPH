// RF-055 (#339): route classification and the 1 MiB body cap. The quota is the shared DB counter
// (public-rate-limit.ts); the injected cases stub it, and one end-to-end case runs the real counter.
import { randomUUID } from "node:crypto";
import { describe, expect, test } from "bun:test";
import { createApp, MAX_BODY_BYTES, requestBodyTooLarge } from "../app.ts";
import {
  ANONYMOUS_INTERACTIVE_LIMIT,
  anonymousBucket,
  anonymousRateLimitKey,
  clientIdentity,
  type AnonymousRateLimiter,
} from "./rate-limit-anonymous.ts";

const BASE = "https://api.example.test";

function requestFor(pathname: string, init: RequestInit = {}): Request {
  return new Request(`${BASE}${pathname}`, init);
}

describe("anonymousBucket", () => {
  test("classifies the credential-free routes the issue lists", () => {
    expect(anonymousBucket("/v1/public/pilot-leads", "POST")).toEqual({
      name: "pilot-lead",
      limit: ANONYMOUS_INTERACTIVE_LIMIT,
    });
    expect(anonymousBucket("/v1/public/vendor-bids/lookup", "GET")?.name).toBe("vendor-bids");
    expect(anonymousBucket("/v1/public/vendor-bids/submit", "POST")?.name).toBe("vendor-bids");
    expect(anonymousBucket("/v1/edge/announce", "POST")?.name).toBe("edge-announce");
    expect(anonymousBucket("/v1/edge/announce/status", "GET")?.name).toBe("edge-announce");
    // Signed webhooks are not counted per IP: a LiveKit sender shares one IP across the cluster.
    expect(anonymousBucket("/v1/webhooks/wompi", "POST")).toBeNull();
    expect(anonymousBucket("/v1/livekit/webhook", "POST")).toBeNull();
    // Secret machine routes stay out of the app quota (single-host callers); nginx limits them.
    expect(anonymousBucket("/v1/internal/radius/c1/authorize", "POST")).toBeNull();
    expect(anonymousBucket("/v1/agents/mcp", "POST")?.name).toBe("mcp-discovery");
    expect(anonymousBucket("/v1/integrations/openbot/mcp", "POST")?.name).toBe("mcp-discovery");
    expect(anonymousBucket("/v1/agents/oauth/token", "POST")?.name).toBe("oauth-discovery");
    expect(anonymousBucket("/v1/payments/wompi/merchant-config", "GET")?.name).toBe(
      "wompi-merchant-config",
    );
    expect(anonymousBucket("/v1/documents/files/c1/g1", "GET")?.name).toBe("document-file-grant");
  });

  test("leaves authenticated and trivial routes alone", () => {
    expect(anonymousBucket("/v1/pqrs", "POST")).toBeNull();
    expect(anonymousBucket("/v1/seguridad/video/pairing/claim", "POST")).toBeNull();
    expect(anonymousBucket("/v1/agents/mcp", "GET")).toBeNull();
    expect(anonymousBucket("/v1/integrations/openbot/mcp", "GET")).toBeNull();
    expect(anonymousBucket("/health", "GET")).toBeNull();
    expect(anonymousBucket("/v1", "GET")).toBeNull();
    expect(anonymousBucket("/v1/public/pilot-leads", "OPTIONS")).toBeNull();
    expect(anonymousBucket("/v1/webhooks/wompi", "HEAD")).toBeNull();
  });
});

describe("anonymousRateLimitKey", () => {
  test("one counter per route bucket and client: the same IP on two buckets never shares a count", () => {
    const req = new Request(BASE, { headers: { "x-real-ip": "203.0.113.7" } });
    const lead = anonymousRateLimitKey(req, { name: "pilot-lead", limit: ANONYMOUS_INTERACTIVE_LIMIT });
    const edge = anonymousRateLimitKey(req, { name: "edge-announce", limit: ANONYMOUS_INTERACTIVE_LIMIT });
    const otherIp = anonymousRateLimitKey(
      new Request(BASE, { headers: { "x-real-ip": "203.0.113.8" } }),
      { name: "pilot-lead", limit: ANONYMOUS_INTERACTIVE_LIMIT },
    );
    expect(lead).not.toBe(edge);
    expect(lead).not.toBe(otherIp);
    expect(lead.startsWith("anon:pilot-lead:")).toBe(true);
  });
});

describe("clientIdentity", () => {
  test("uses X-Real-IP only (ignores X-Forwarded-For) and hashes the address", () => {
    const withBoth = requestFor("/v1/public/pilot-leads", {
      headers: { "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.9, 203.0.113.7" },
    });
    const sameIp = requestFor("/v1/public/pilot-leads", { headers: { "x-real-ip": "203.0.113.7" } });
    const otherIp = requestFor("/v1/public/pilot-leads", { headers: { "x-real-ip": "203.0.113.8" } });
    const forwardedOnly = requestFor("/v1/public/pilot-leads", {
      headers: { "x-forwarded-for": "198.51.100.9, 203.0.113.7" },
    });
    expect(clientIdentity(withBoth)).toBe(clientIdentity(sameIp));
    expect(clientIdentity(withBoth)).not.toBe(clientIdentity(otherIp));
    const noIp = requestFor("/v1/public/pilot-leads");
    expect(clientIdentity(forwardedOnly)).toBe(clientIdentity(noIp));
    expect(clientIdentity(forwardedOnly)).not.toBe(clientIdentity(withBoth));
    expect(clientIdentity(withBoth)).not.toContain("203.0.113.7");

    const bucket = anonymousBucket("/v1/public/pilot-leads", "POST");
    expect(bucket).not.toBeNull();
    if (bucket) {
      const key = anonymousRateLimitKey(withBoth, bucket);
      expect(key.startsWith("anon:pilot-lead:")).toBe(true);
      expect(key).not.toContain("203.0.113.7");
    }
  });

  test("IPv6 addresses in one /64 share a bucket, a different /64 does not", () => {
    const a = clientIdentity(requestFor("/v1/public/pilot-leads", { headers: { "x-real-ip": "2001:db8:1:2::1" } }));
    const b = clientIdentity(requestFor("/v1/public/pilot-leads", { headers: { "x-real-ip": "2001:db8:1:2:9:9:9:9" } }));
    const c = clientIdentity(requestFor("/v1/public/pilot-leads", { headers: { "x-real-ip": "2001:db8:1:3::1" } }));
    expect(b).toBe(a);
    expect(c).not.toBe(a);
  });
});

describe("requestBodyTooLarge", () => {
  const oversized = "x".repeat(MAX_BODY_BYTES + 1);

  test("a declared oversized body is too large whatever the content type", async () => {
    for (const contentType of ["application/json", "text/plain", "multipart/form-data; boundary=x"]) {
      const req = requestFor("/v1/pqrs", {
        method: "POST",
        headers: { "content-type": contentType, "content-length": String(MAX_BODY_BYTES + 1) },
        body: oversized,
      });
      expect(await requestBodyTooLarge(req)).toBe(true);
    }
  });

  test("an oversized body without a declared length is counted from the stream", async () => {
    const req = requestFor("/v1/pqrs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: oversized,
    });
    req.headers.delete("content-length");
    expect(await requestBodyTooLarge(req)).toBe(true);
  });

  test("a small body passes, and multipart uploads and the CSV import are exempt", async () => {
    const small = requestFor("/v1/pqrs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(await requestBodyTooLarge(small)).toBe(false);

    const multipart = requestFor("/v1/documents/assets", {
      method: "POST",
      headers: {
        "content-type": "multipart/form-data; boundary=x",
        "content-length": String(MAX_BODY_BYTES + 1),
      },
      body: oversized,
    });
    expect(await requestBodyTooLarge(multipart)).toBe(false);

    const csvImport = requestFor("/v1/onboarding/imports", {
      method: "POST",
      headers: { "content-type": "text/csv", "content-length": String(MAX_BODY_BYTES + 1) },
      body: oversized,
    });
    expect(await requestBodyTooLarge(csvImport)).toBe(false);
  });
});

describe("app wiring (RF-055, #339)", () => {
  test("a JSON body over 1 MiB answers 413 payload_too_large before the handler", async () => {
    const app = createApp();
    const res = await app.handle(
      requestFor("/v1/public/pilot-leads", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": String(MAX_BODY_BYTES + 1),
          "x-real-ip": "203.0.113.7",
        },
        body: "x".repeat(MAX_BODY_BYTES + 1),
      }),
    );
    expect(res.status).toBe(413);
    expect(res.headers.get("x-request-id")).not.toBeNull();
    expect(await res.json()).toMatchObject({ error: "payload_too_large" });
  });

  test("a small body passes the cap and reaches the handler validation", async () => {
    const app = createApp();
    const res = await app.handle(
      requestFor("/v1/public/pilot-leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "203.0.113.7" },
        body: "{}",
      }),
    );
    expect(res.status).toBe(422);
  });

  test("an exhausted anonymous quota answers 429 rate_limited with Retry-After", async () => {
    const denyAll: AnonymousRateLimiter = {
      consume: async () => false,
    };
    const app = createApp({ anonymousRateLimiter: denyAll });
    const res = await app.handle(
      requestFor("/v1/public/pilot-leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "203.0.113.7" },
        body: "{}",
      }),
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    expect(await res.json()).toMatchObject({ error: "rate_limited" });

    const preflight = await app.handle(
      requestFor("/v1/public/pilot-leads", { method: "OPTIONS", headers: { origin: BASE } }),
    );
    expect(preflight.status).not.toBe(429);
  });

  test("the anonymous quota never refuses an authenticated route, but the body cap still applies", async () => {
    const denyAll: AnonymousRateLimiter = {
      consume: async () => false,
    };
    const app = createApp({ anonymousRateLimiter: denyAll });
    const small = await app.handle(
      requestFor("/v1/pqrs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(small.status).not.toBe(429);

    const oversized = await app.handle(
      requestFor("/v1/pqrs", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": String(MAX_BODY_BYTES + 1),
        },
        body: "x".repeat(MAX_BODY_BYTES + 1),
      }),
    );
    expect(oversized.status).toBe(413);
  });

  test("the default quota is the shared DB counter: the 121st anonymous request from one client answers 429", async () => {
    // A fresh client id per run, so earlier runs' counts in the shared rate_limit table cannot leak in.
    const client = `test-${randomUUID()}`;
    const app = createApp();
    const statuses: number[] = [];
    for (let i = 0; i < ANONYMOUS_INTERACTIVE_LIMIT.max + 1; i++) {
      const res = await app.handle(
        requestFor("/v1/edge/announce/status", { headers: { "x-real-ip": client } }),
      );
      statuses.push(res.status);
    }
    expect(statuses.slice(0, ANONYMOUS_INTERACTIVE_LIMIT.max).every((s) => s !== 429)).toBe(true);
    expect(statuses[ANONYMOUS_INTERACTIVE_LIMIT.max]).toBe(429);
  });

  test("a request without the proxy client address is not counted, even when the quota refuses everything", async () => {
    const denyAll: AnonymousRateLimiter = { consume: async () => false };
    const app = createApp({ anonymousRateLimiter: denyAll });
    const res = await app.handle(requestFor("/v1/edge/announce/status"));
    expect(res.status).not.toBe(429);
  });

  test("a quota store failure admits the request instead of answering 500", async () => {
    const broken: AnonymousRateLimiter = {
      consume: async () => {
        throw new Error("rate_limit store unavailable");
      },
    };
    const app = createApp({ anonymousRateLimiter: broken });
    const res = await app.handle(
      requestFor("/v1/public/pilot-leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "203.0.113.7" },
        body: "{}",
      }),
    );
    expect(res.status).not.toBe(429);
    expect(res.status).not.toBe(500);
  });
});
