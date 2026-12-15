// RF-055 (#339): the anonymous-route rate limiter and the 1 MiB body cap, without a database.
// The limiter is pure in-memory logic with an injected clock; the app-wiring cases use routes whose
// handlers answer before touching the database (pilot-lead validation, the oversized/rate refusals).
import { describe, expect, test } from "bun:test";
import { createApp, MAX_BODY_BYTES, requestBodyTooLarge } from "../app.ts";
import {
  ANONYMOUS_INTERACTIVE_LIMIT,
  ANONYMOUS_MACHINE_LIMIT,
  anonymousBucket,
  anonymousRateLimitKey,
  clientIdentity,
  createAnonymousRateLimiter,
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
    expect(anonymousBucket("/v1/webhooks/wompi", "POST")).toEqual({
      name: "wompi-webhook",
      limit: ANONYMOUS_MACHINE_LIMIT,
    });
    expect(anonymousBucket("/v1/livekit/webhook", "POST")?.name).toBe("livekit-webhook");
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

describe("createAnonymousRateLimiter", () => {
  test("admits up to max in the window, refuses the next, and restarts after windowMs", () => {
    let now = 1_700_000_000_000;
    const limiter = createAnonymousRateLimiter(() => now);
    const limit = { max: 3, windowMs: 60_000 };
    const decisions = [
      limiter.consume("k", limit),
      limiter.consume("k", limit),
      limiter.consume("k", limit),
      limiter.consume("k", limit),
    ];
    expect(decisions.map((d) => d.allowed)).toEqual([true, true, true, false]);
    expect(decisions[3]?.remaining).toBe(0);
    expect(decisions[3]?.retryAfterSeconds).toBe(60);

    now += 30_000;
    expect(limiter.consume("k", limit).allowed).toBe(false);
    expect(limiter.consume("other-key", limit).allowed).toBe(true);

    now += 30_001;
    expect(limiter.consume("k", limit).allowed).toBe(true);
  });

  test("the window anchors at the first request of the bucket, per key", () => {
    let now = 0;
    const limiter = createAnonymousRateLimiter(() => now);
    const limit = { max: 1, windowMs: 10_000 };
    expect(limiter.consume("a", limit).allowed).toBe(true);
    now = 9_999;
    expect(limiter.consume("a", limit).allowed).toBe(false);
    expect(limiter.consume("b", limit).allowed).toBe(true);
    now = 10_000;
    expect(limiter.consume("a", limit).allowed).toBe(true);
    expect(limiter.consume("b", limit).allowed).toBe(false);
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
      expect(key.startsWith("pilot-lead:")).toBe(true);
      expect(key).not.toContain("203.0.113.7");
    }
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
      consume: () => ({ allowed: false, retryAfterSeconds: 42, remaining: 0 }),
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
    expect(res.headers.get("retry-after")).toBe("42");
    expect(await res.json()).toMatchObject({ error: "rate_limited" });

    const preflight = await app.handle(
      requestFor("/v1/public/pilot-leads", { method: "OPTIONS", headers: { origin: BASE } }),
    );
    expect(preflight.status).not.toBe(429);
  });

  test("the anonymous quota never refuses an authenticated route, but the body cap still applies", async () => {
    const denyAll: AnonymousRateLimiter = {
      consume: () => ({ allowed: false, retryAfterSeconds: 42, remaining: 0 }),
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
});
