import { afterEach, describe, expect, it } from "bun:test";
import { createServer as createHttpServer, type Server } from "node:http";
import { type ApiHealthOptions, checkApiHealth, startHeadlessService } from "../src/headless";

// Public contract of the headless build: the HTTP surface that the platform
// relies on (health probe, browser routes disabled, JSON 404 fallback).
// Each test starts the service on an ephemeral loopback port and closes it.

let server: Server | undefined;
const stubServers: Server[] = [];
const previousApiUrl = process.env.GESTIAPH_API_URL;

async function start(apiOptions?: ApiHealthOptions): Promise<string> {
  server = await startHeadlessService(0, "127.0.0.1", undefined, apiOptions);
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("headless service did not bind to a TCP port");
  }
  return `http://127.0.0.1:${address.port}`;
}

function stop(): Promise<void> {
  const current = server;
  server = undefined;
  if (!current) return Promise.resolve();
  return new Promise((resolve, reject) => {
    current.close((error) => (error ? reject(error) : resolve()));
  });
}

afterEach(async () => {
  await stop();
  if (previousApiUrl === undefined) delete process.env.GESTIAPH_API_URL;
  else process.env.GESTIAPH_API_URL = previousApiUrl;
  for (const stub of stubServers.splice(0)) {
    if (stub.listening) {
      const { promise, resolve, reject } = Promise.withResolvers<void>();
      stub.close((e) => (e ? reject(e) : resolve()));
      await promise;
    }
  }
});

/** Local HTTP stub standing in for the GestiaPH API's public GET /health. */
async function startApiStub(status = 200): Promise<{ base: string; seen: string[] }> {
  const seen: string[] = [];
  const stub = createHttpServer((request, response) => {
    seen.push(`${request.method} ${request.url}`);
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify({ status: "ok", service: "gestiaph-api", version: "test" }));
  });
  stubServers.push(stub);
  const listening = Promise.withResolvers<void>();
  stub.once("error", listening.reject);
  stub.listen(0, "127.0.0.1", listening.resolve);
  await listening.promise;
  const address = stub.address();
  if (address === null || typeof address === "string") throw new Error("api stub did not bind");
  return { base: `http://127.0.0.1:${address.port}`, seen };
}

async function closedLoopbackBase(): Promise<string> {
  const probe = createHttpServer();
  const listening = Promise.withResolvers<void>();
  probe.once("error", listening.reject);
  probe.listen(0, "127.0.0.1", listening.resolve);
  await listening.promise;
  const address = probe.address();
  if (address === null || typeof address === "string") throw new Error("probe did not bind");
  const { port } = address;
  const closed = Promise.withResolvers<void>();
  probe.close((e) => (e ? closed.reject(e) : closed.resolve()));
  await closed.promise;
  return `http://127.0.0.1:${port}`;
}

describe("headless agent runtime contract", () => {
  it("defaults to loopback when HOST is unset", async () => {
    const previousHost = process.env.HOST;
    delete process.env.HOST;
    try {
      server = await startHeadlessService(0);
      const address = server.address();
      if (address === null || typeof address === "string") {
        throw new Error("headless service did not bind to a TCP port");
      }
      expect(address.address).toBe("127.0.0.1");
    } finally {
      await stop();
      if (previousHost === undefined) delete process.env.HOST;
      else process.env.HOST = previousHost;
    }
  });

  it("GET /health answers 200 with the headless status payload and unconfigured API when GESTIAPH_API_URL is absent", async () => {
    delete process.env.GESTIAPH_API_URL;
    const base = await start();

    const response = await fetch(`${base}/health`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({
      status: "ok",
      runtime: "headless",
      api: { status: "unconfigured", configured: false },
    });
  });

  it("GET /health reports api ok when GESTIAPH_API_URL points at an API answering /health", async () => {
    const stub = await startApiStub(200);
    process.env.GESTIAPH_API_URL = stub.base;
    const base = await start();

    const response = await fetch(`${base}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      runtime: "headless",
      api: { status: "ok", configured: true },
    });
    expect(stub.seen).toEqual(["GET /health"]);
  });

  it("GET /health stays 200 degraded (api unreachable) when the configured API is down", async () => {
    const base = await start({ apiUrl: await closedLoopbackBase(), timeoutMs: 500 });

    const response = await fetch(`${base}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      runtime: "headless",
      api: { status: "unreachable", configured: true, reason: "unreachable" },
    });
  });

  it("GET /health stays 200 degraded when the API answers non-2xx", async () => {
    const stub = await startApiStub(503);
    const base = await start({ apiUrl: stub.base });

    const response = await fetch(`${base}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      runtime: "headless",
      api: { status: "unreachable", configured: true, reason: "http_error", httpStatus: 503 },
    });
  });

  it("checkApiHealth sanitizes thrown errors (no URL, credentials or paths leak)", async () => {
    const secret = "s3cr3t-token";
    const result = await checkApiHealth({
      apiUrl: "http://127.0.0.1:9",
      fetchFn: (async () => {
        throw new Error(`fetch failed for http://user:${secret}@127.0.0.1:9/health at /private/secret/path`);
      }) as unknown as typeof fetch,
    });

    expect(result).toEqual({ status: "unreachable", configured: true, reason: "unreachable" });
    expect(JSON.stringify(result)).not.toContain(secret);
    expect(JSON.stringify(result)).not.toContain("/private");
    expect(JSON.stringify(result)).not.toContain("127.0.0.1");
  });

  it("checkApiHealth times out and rejects credentialed or invalid URLs without calling fetch", async () => {
    let calls = 0;
    const counting = (async () => {
      calls++;
      return new Response("{}");
    }) as unknown as typeof fetch;
    expect(await checkApiHealth({ apiUrl: "http://user:pw@127.0.0.1:9", fetchFn: counting })).toEqual({
      status: "unreachable",
      configured: true,
      reason: "invalid_url",
    });
    expect(calls).toBe(0);

    const timedOut = await checkApiHealth({
      apiUrl: "http://127.0.0.1:9",
      timeoutMs: 20,
      fetchFn: ((_url: unknown, init?: { signal?: AbortSignal }) => {
        const deferred = Promise.withResolvers<Response>();
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted http://user:pw@127.0.0.1:9/private");
          error.name = "AbortError";
          deferred.reject(error);
        });
        return deferred.promise;
      }) as unknown as typeof fetch,
    });
    expect(timedOut).toEqual({ status: "unreachable", configured: true, reason: "timeout" });
    expect(JSON.stringify(timedOut)).not.toContain("pw");
  });

  it("GET /browser answers 503 JSON because the headless build has no browser", async () => {
    const base = await start();

    const response = await fetch(`${base}/browser`);

    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ error: "browser unavailable in headless build" });
  });

  it("nested /browser paths also answer 503 JSON", async () => {
    const base = await start();

    const response = await fetch(`${base}/browser/sessions/abc`);

    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ error: "browser unavailable in headless build" });
  });

  it("unknown routes answer 404 JSON", async () => {
    const base = await start();

    const response = await fetch(`${base}/does-not-exist`);

    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ error: "not found" });
  });
});
