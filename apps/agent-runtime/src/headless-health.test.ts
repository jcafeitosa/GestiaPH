/**
 * Coverage for headless.ts health probe + startup paths (#581 follow-up).
 * Real loopback servers only; fetchFn injected where the timeout branch needs
 * a genuinely pending response (real delay documented inline).
 */

import { afterEach, describe, expect, test } from "bun:test";
import { createServer, type Server } from "node:http";
import { checkApiHealth, startHeadlessService, startRuntimeService } from "./headless";

const servers: Server[] = [];

function listen(server: Server): Promise<number> {
  servers.push(server);
  const { promise, resolve, reject } = Promise.withResolvers();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const a = server.address();
    if (a === null || typeof a === "string") return reject(new Error("no port"));
    resolve(a.port);
  });
  return promise as Promise<number>;
}

afterEach(async () => {
  for (const s of servers.splice(0)) {
    s.closeAllConnections();
    if (s.listening) await new Promise((resolve) => s.close(() => resolve(undefined)));
  }
});

describe("checkApiHealth", () => {
  test("unconfigured when no URL anywhere", async () => {
    const prev = process.env.GESTIAPH_API_URL;
    delete process.env.GESTIAPH_API_URL;
    try {
      expect(await checkApiHealth({ apiUrl: undefined })).toEqual({ status: "unconfigured", configured: false });
      expect(await checkApiHealth({ apiUrl: "   " })).toEqual({ status: "unconfigured", configured: false });
    } finally {
      if (prev !== undefined) process.env.GESTIAPH_API_URL = prev;
    }
  });

  test("invalid URL collapses to invalid_url without leaking it", async () => {
    const r = await checkApiHealth({ apiUrl: "http://user:pass@127.0.0.1:9" });
    expect(r).toEqual({ status: "unreachable", configured: true, reason: "invalid_url" });
    const r2 = await checkApiHealth({ apiUrl: "ftp://127.0.0.1:9" });
    expect(r2.reason).toBe("invalid_url");
    const r3 = await checkApiHealth({ apiUrl: "::not a url::" });
    expect(r3.reason).toBe("invalid_url");
  });

  test("ok against a real 200 health server, with and without /health suffix", async () => {
    const seen: string[] = [];
    const port = await listen(
      createServer((_req, res) => {
        seen.push(String(_req.url));
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ status: "ok" }));
      }),
    );
    expect(await checkApiHealth({ apiUrl: "http://127.0.0.1:" + String(port) })).toEqual({ status: "ok", configured: true });
    expect(await checkApiHealth({ apiUrl: "http://127.0.0.1:" + String(port) + "/health" })).toEqual({ status: "ok", configured: true });
    expect(await checkApiHealth({ apiUrl: "http://127.0.0.1:" + String(port) + "/v1/health?x=1#frag" })).toEqual({ status: "ok", configured: true });
    expect(seen).toEqual(["/health", "/health", "/v1/health"]);
  });

  test("http_error carries integer status and never the URL", async () => {
    const port = await listen(
      createServer((_req, res) => {
        res.writeHead(503, { "content-type": "text/plain" });
        res.end("down at http://internal-secret-host");
      }),
    );
    const r = await checkApiHealth({ apiUrl: "http://127.0.0.1:" + String(port) });
    expect(r).toEqual({ status: "unreachable", configured: true, reason: "http_error", httpStatus: 503 });
    expect(JSON.stringify(r)).not.toContain("internal-secret-host");
  });

  test("unreachable port collapses to unreachable (connection refused)", async () => {
    const probe = createServer();
    const deadPort = await listen(probe);
    await new Promise((resolve) => probe.close(() => resolve(undefined)));
    const r = await checkApiHealth({ apiUrl: "http://127.0.0.1:" + String(deadPort) });
    expect(r.reason).toBe("unreachable");
  });

  test("timeout branch: genuinely pending response + short explicit timeout", async () => {
    // Real delay is the point: the abort timer must fire against a pending
    // socket, which fake timers cannot drive through real TCP.
    const port = await listen(
      createServer((_req, res) => {
        setTimeout(() => {
          if (!res.destroyed) {
            res.writeHead(200, { "content-type": "application/json" });
            res.end("{}");
          }
        }, 5_000).unref();
      }),
    );
    const r = await checkApiHealth({ apiUrl: "http://127.0.0.1:" + String(port), timeoutMs: 50 });
    expect(r.reason).toBe("timeout");
  });

  test("timeout from env var GESTIAPH_API_TIMEOUT_MS", async () => {
    const prev = process.env.GESTIAPH_API_TIMEOUT_MS;
    process.env.GESTIAPH_API_TIMEOUT_MS = "50";
    try {
      const port = await listen(
        createServer((_req, res) => {
          setTimeout(() => {
            if (!res.destroyed) {
              res.writeHead(200, { "content-type": "application/json" });
              res.end("{}");
            }
          }, 5_000).unref();
        }),
      );
      const r = await checkApiHealth({ apiUrl: "http://127.0.0.1:" + String(port) });
      expect(r.reason).toBe("timeout");
    } finally {
      if (prev === undefined) delete process.env.GESTIAPH_API_TIMEOUT_MS;
      else process.env.GESTIAPH_API_TIMEOUT_MS = prev;
    }
  });

  test("non-function fetchFn collapses to unreachable", async () => {
    const r = await checkApiHealth({ apiUrl: "http://127.0.0.1:9", fetchFn: undefined as never });
    // undefined falls back to global fetch; use a bogus value to hit the guard
    const r2 = await checkApiHealth({ apiUrl: "http://127.0.0.1:9", fetchFn: 42 as never });
    expect(r2.reason).toBe("unreachable");
    expect(r.status).toBeDefined();
  });

  test("fetchFn rejecting with AbortError name maps to timeout even without signal abort", async () => {
    const abortingFetch: typeof fetch = async () => {
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    };
    const r = await checkApiHealth({ apiUrl: "http://127.0.0.1:9/base", fetchFn: abortingFetch });
    expect(r.reason).toBe("timeout");
  });

  test("fetchFn rejecting generically maps to unreachable", async () => {
    const failingFetch: typeof fetch = async () => {
      throw new Error("socket hang up with secret-looking text");
    };
    const r = await checkApiHealth({ apiUrl: "http://127.0.0.1:9", fetchFn: failingFetch });
    expect(r.reason).toBe("unreachable");
    expect(JSON.stringify(r)).not.toContain("secret-looking");
  });
});

describe("headless service /health endpoint", () => {
  test("GET /health is 200 with api field degraded when API is down", async () => {
    const upstreamPort = await listen(
      createServer((_req, res) => {
        res.writeHead(500, { "content-type": "text/plain" });
        res.end("boom");
      }),
    );
    const server = await startHeadlessService(0, "127.0.0.1", undefined, {
      apiUrl: "http://127.0.0.1:" + String(upstreamPort),
    });
    const addr = server.address();
    if (addr === null || typeof addr === "string") throw new Error("no port");
    const res = await fetch("http://127.0.0.1:" + String(addr.port) + "/health");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; runtime: string; api: { status: string; reason?: string } };
    expect(body.status).toBe("ok");
    expect(body.runtime).toBe("headless");
    expect(body.api.status).toBe("unreachable");
    expect(body.api.reason).toBe("http_error");
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
  });

  test("GET /browser and unknown routes answer 503/404", async () => {
    const server = await startHeadlessService(0, "127.0.0.1");
    const addr = server.address();
    if (addr === null || typeof addr === "string") throw new Error("no port");
    const base = "http://127.0.0.1:" + String(addr.port);
    const browser = await fetch(base + "/browser");
    expect(browser.status).toBe(503);
    const missing = await fetch(base + "/nope");
    expect(missing.status).toBe(404);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
  });
});

describe("startRuntimeService startup failure paths (in-process)", () => {
  test("occupied port throws with phase context", async () => {
    const blocker = createServer();
    const port = await listen(blocker);
    const { mkdtempSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const root = mkdtempSync(join(tmpdir(), "gestiaph-headless-port-"));
    try {
      await expect(
        startRuntimeService({ volumeRoot: root, organizationId: "o1", userId: "u1", port, host: "127.0.0.1" }),
      ).rejects.toThrow();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("empty volume root / org / user rejected before any I/O", async () => {
    await expect(startRuntimeService({ volumeRoot: "  ", organizationId: "o", userId: "u" })).rejects.toThrow("volume root");
    await expect(startRuntimeService({ volumeRoot: "/tmp/x", organizationId: " ", userId: "u" })).rejects.toThrow("organization and user");
    await expect(startRuntimeService({ volumeRoot: "/tmp/x", organizationId: "o", userId: " " })).rejects.toThrow("organization and user");
  });
});