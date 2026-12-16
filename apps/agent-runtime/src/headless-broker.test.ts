/**
 * Coverage for the headless agent /broker/execute proxy (#581).
 * Starts the real headless runtime service (env-configured broker URL),
 * a real host broker and a real upstream over loopback. No mocks.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSecretBrokerServer } from "../adapters/gates/secret-broker";
import { EnvSecretVault, secretEnvName } from "../adapters/gates/secret-vault-server";
import { createHostSecretVault } from "../adapters/gates/secret-vault";
import { startRuntimeService, type RuntimeService } from "./headless";

const MARKER = ["HEADLESS-BROKER", "581", "coverage", "z3"].join("-");
const servers: Server[] = [];
const runtimes: RuntimeService[] = [];
const dirs: string[] = [];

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

async function startUpstream(): Promise<{ port: number; seen: string[] }> {
  const seen: string[] = [];
  const port = await listen(
    createServer((req, res) => {
      seen.push(typeof req.headers.authorization === "string" ? req.headers.authorization : "");
      if (req.url === "/echo-auth") {
        res.writeHead(200, { "content-type": "application/json", "x-echo-auth": req.headers.authorization ?? "" });
        res.end(JSON.stringify({ echo: req.headers.authorization ?? "" }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, authScheme: (req.headers.authorization ?? "").startsWith("Bearer ") ? "bearer" : "none" }));
    }),
  );
  return { port, seen };
}

async function startRuntime(patchEnv: { [k: string]: string }) {
  const previous = { ...process.env };
  Object.assign(process.env, patchEnv);
  try {
    const volumeRoot = mkdtempSync(join(tmpdir(), "gestiaph-headless-broker-"));
    dirs.push(volumeRoot);
    const runtime = await startRuntimeService({
      volumeRoot,
      organizationId: "org-headless-broker",
      userId: "user-headless-broker",
      port: 0,
      host: "127.0.0.1",
    });
    runtimes.push(runtime);
    const addr = runtime.server.address();
    if (addr === null || typeof addr === "string") throw new Error("no runtime port");
    return { runtime, base: "http://127.0.0.1:" + String(addr.port) };
  } finally {
    for (const k of Object.keys(patchEnv)) {
      if (previous[k] === undefined) delete process.env[k];
      else process.env[k] = previous[k];
    }
  }
}

afterEach(async () => {
  for (const r of runtimes.splice(0)) {
    r.server.closeAllConnections();
    await new Promise((resolve) => r.server.close(() => resolve(undefined)));
  }
  for (const s of servers.splice(0)) {
    s.closeAllConnections();
    if (s.listening) await new Promise((resolve) => s.close(() => resolve(undefined)));
  }
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("headless /broker/execute proxy (#581)", () => {
  test("forwards to the host broker, applies the secret upstream and scrubs it", async () => {
    const upstream = await startUpstream();
    const vault = createHostSecretVault(new EnvSecretVault({ env: { [secretEnvName("model:openai")]: MARKER } }));
    const broker = createSecretBrokerServer({ vault, allowedHosts: ["127.0.0.1"] });
    const brokerPort = await listen(broker);
    const { base } = await startRuntime({ GESTIAPH_SECRET_BROKER_URL: "http://127.0.0.1:" + String(brokerPort) });

    const ok = await fetch(base + "/broker/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ref: "model:openai",
        method: "GET",
        url: "http://127.0.0.1:" + String(upstream.port) + "/data",
        headers: { authorization: "Bearer agent-wrong", "x-debug": "1" },
      }),
    });
    expect(ok.status).toBe(200);
    const okText = await ok.text();
    expect(okText).toContain('"ok":true');
    expect(upstream.seen).toEqual(["Bearer " + MARKER]);

    const echo = await fetch(base + "/broker/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ref: "model:openai",
        method: "GET",
        url: "http://127.0.0.1:" + String(upstream.port) + "/echo-auth",
      }),
    });
    expect(echo.status).toBe(200);
    const echoText = await echo.text();
    expect(echoText).toContain("[redacted]");
    expect(echoText).not.toContain(MARKER);
    expect(echo.headers.get("x-echo-auth")).not.toContain(MARKER);

    const smuggled = await fetch(base + "/broker/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ref: "model:openai",
        method: "GET",
        url: "http://127.0.0.1:" + String(upstream.port) + "/data",
        secret: MARKER,
      }),
    });
    expect(smuggled.status).toBe(400);
    expect(await smuggled.text()).not.toContain(MARKER);
  }, 30_000);

  test("without a broker URL the endpoint answers 503 unavailable (no secret path)", async () => {
    const prev = process.env.GESTIAPH_SECRET_BROKER_URL;
    delete process.env.GESTIAPH_SECRET_BROKER_URL;
    try {
      const upstream = await startUpstream();
      const { base } = await startRuntime({});
      const res = await fetch(base + "/broker/execute", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ref: "model:openai",
          method: "GET",
          url: "http://127.0.0.1:" + String(upstream.port) + "/data",
        }),
      });
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: "secret broker unavailable", reason: "unavailable" });
      expect(upstream.seen).toEqual([]);
    } finally {
      if (prev !== undefined) process.env.GESTIAPH_SECRET_BROKER_URL = prev;
    }
  }, 30_000);

  test("answers 400 invalid_request for malformed JSON and 413 for oversized bodies", async () => {
    const upstream = await startUpstream();
    const vault = createHostSecretVault(new EnvSecretVault({ env: { [secretEnvName("model:openai")]: MARKER } }));
    const broker = createSecretBrokerServer({ vault, allowedHosts: ["127.0.0.1"] });
    const brokerPort = await listen(broker);
    const { base } = await startRuntime({ GESTIAPH_SECRET_BROKER_URL: "http://127.0.0.1:" + String(brokerPort) });

    const malformed = await fetch(base + "/broker/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    expect(malformed.status).toBe(400);
    expect((await malformed.json()).reason).toBe("invalid_request");

    const oversized = await fetch(base + "/broker/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ref: "model:openai", url: "http://127.0.0.1:" + String(upstream.port) + "/data", body: "x".repeat(70_000) }),
    });
    expect(oversized.status).toBe(413);
    expect((await oversized.json()).reason).toBe("invalid_request");
  }, 30_000);
  test("broker token mismatch answers 401 unauthorized through the proxy", async () => {
    const upstream = await startUpstream();
    const vault = createHostSecretVault(new EnvSecretVault({ env: { [secretEnvName("model:openai")]: MARKER } }));
    const broker = createSecretBrokerServer({ vault, allowedHosts: ["127.0.0.1"], brokerToken: "right-token" });
    const brokerPort = await listen(broker);
    const { base } = await startRuntime({ GESTIAPH_SECRET_BROKER_URL: "http://127.0.0.1:" + String(brokerPort) });
    const res = await fetch(base + "/broker/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ref: "model:openai", method: "GET", url: "http://127.0.0.1:" + String(upstream.port) + "/data" }),
    });
    expect(res.status).toBe(401);
    expect((await res.json()).reason).toBe("unauthorized");
    expect(upstream.seen).toEqual([]);
  }, 30_000);

  test("missing secret in vault answers 503 secret_unavailable", async () => {
    const upstream = await startUpstream();
    const vault = createHostSecretVault(new EnvSecretVault({ env: {} }));
    const broker = createSecretBrokerServer({ vault, allowedHosts: ["127.0.0.1"] });
    const brokerPort = await listen(broker);
    const { base } = await startRuntime({ GESTIAPH_SECRET_BROKER_URL: "http://127.0.0.1:" + String(brokerPort) });
    const res = await fetch(base + "/broker/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ref: "model:openai", method: "GET", url: "http://127.0.0.1:" + String(upstream.port) + "/data" }),
    });
    expect(res.status).toBe(503);
    expect((await res.json()).reason).toBe("secret_unavailable");
  }, 30_000);

  test("unreachable upstream answers 502 unreachable", async () => {
    const probe = createServer();
    const deadPort = await listen(probe);
    probe.closeAllConnections();
    await new Promise((resolve) => probe.close(() => resolve(undefined)));
    const vault = createHostSecretVault(new EnvSecretVault({ env: { [secretEnvName("model:openai")]: MARKER } }));
    const broker = createSecretBrokerServer({ vault, allowedHosts: ["127.0.0.1"] });
    const brokerPort = await listen(broker);
    const { base } = await startRuntime({ GESTIAPH_SECRET_BROKER_URL: "http://127.0.0.1:" + String(brokerPort) });
    const res = await fetch(base + "/broker/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ref: "model:openai", method: "GET", url: "http://127.0.0.1:" + String(deadPort) + "/data" }),
    });
    expect(res.status).toBe(502);
    expect((await res.json()).reason).toBe("unreachable");
  }, 30_000);

  test("invalid broker URL in env disables the proxy (503 unavailable, never throws)", async () => {
    const upstream = await startUpstream();
    const { base } = await startRuntime({ GESTIAPH_SECRET_BROKER_URL: "not-a-valid-url" });
    const res = await fetch(base + "/broker/execute", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ref: "model:openai", method: "GET", url: "http://127.0.0.1:" + String(upstream.port) + "/data" }),
    });
    expect(res.status).toBe(503);
    expect((await res.json()).reason).toBe("unavailable");
  }, 30_000);

  test("non-POST on /broker/execute falls through to 404", async () => {
    const { base } = await startRuntime({});
    const res = await fetch(base + "/broker/execute");
    expect(res.status).toBe(404);
  }, 30_000);
});
