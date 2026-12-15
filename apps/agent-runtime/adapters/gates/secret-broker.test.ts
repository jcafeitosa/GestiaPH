import { afterEach, describe, expect, test } from "bun:test";
import { createServer as createHttpServer, type Server } from "node:http";
import {
  BrokeredRequestError,
  createSecretBroker,
  createSecretBrokerServer,
} from "./secret-broker";
import { createHostSecretVault, SecretVaultUnavailableError } from "./secret-vault";
import { EnvSecretVault, secretEnvName } from "./secret-vault-server";

const MARKER = ["GESTIAPH-MARKER", "581", "broker-unit", "k7"].join("-");

const servers: Server[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    if (server.listening) {
      const { promise, resolve, reject } = Promise.withResolvers<void>();
      server.close((e) => (e ? reject(e) : resolve()));
      await promise;
    }
  }
});

function listen(server: Server): Promise<number> {
  servers.push(server);
  const { promise, resolve, reject } = Promise.withResolvers<number>();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    if (address === null || typeof address === "string") return reject(new Error("no port"));
    resolve(address.port);
  });
  return promise;
}

interface Seen {
  authorization?: string;
  apiKey?: string;
  method?: string;
  body: string;
}

async function startUpstream(
  handler?: (request: import("node:http").IncomingMessage, response: import("node:http").ServerResponse) => void,
): Promise<{ port: number; seen: Seen }> {
  const seen: Seen = { body: "" };
  const server = createHttpServer((request, response) => {
    seen.authorization = request.headers.authorization;
    seen.apiKey = request.headers["x-api-key"];
    seen.method = request.method;
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      seen.body = Buffer.concat(chunks).toString("utf8");
      if (handler) return handler(request, response);
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ ok: true }));
    });
  });
  return { port: await listen(server), seen };
}

function envVault(extra: Record<string, string> = {}) {
  return createHostSecretVault(new EnvSecretVault({ env: { GESTIAPH_SECRET_MODEL_OPENAI: MARKER, ...extra } }));
}

describe("EnvSecretVault (initial server-side implementation)", () => {
  test("maps refs to server environment names", () => {
    expect(secretEnvName("model:openai")).toBe("GESTIAPH_SECRET_MODEL_OPENAI");
    expect(secretEnvName("mcp:google-calendar")).toBe("GESTIAPH_SECRET_MCP_GOOGLE_CALENDAR");
  });

  test("answers existence and brokered use without exposing a getter", async () => {
    const vault = envVault();
    expect(await vault.hasSecret("model:openai")).toBe(true);
    expect(await vault.hasSecret("model:missing")).toBe(false);
    const applied = await vault.withSecret("model:openai", async (secret) => secret === MARKER);
    expect(applied).toBe(true);
  });

  test("missing or empty values fail closed with a sanitized error", async () => {
    const vault = envVault({ GESTIAPH_SECRET_MODEL_EMPTY: "" });
    await expect(vault.withSecret("model:missing", async () => "x")).rejects.toBeInstanceOf(
      SecretVaultUnavailableError,
    );
    await expect(vault.withSecret("model:empty", async () => "x")).rejects.toBeInstanceOf(
      SecretVaultUnavailableError,
    );
  });

  test("provisioning is not supported by the env implementation", async () => {
    const vault = envVault();
    await expect(vault.putSecret("model:openai", "x")).rejects.toBeInstanceOf(SecretVaultUnavailableError);
    await expect(vault.deleteSecret("model:openai")).rejects.toBeInstanceOf(SecretVaultUnavailableError);
  });
});

describe("createSecretBroker executor", () => {
  test("applies the bearer credential outbound and returns only the result", async () => {
    const upstream = await startUpstream();
    const broker = createSecretBroker({ vault: envVault(), allowedHosts: ["127.0.0.1"] });
    const result = await broker.execute({
      ref: "model:openai",
      method: "POST",
      url: `http://127.0.0.1:${upstream.port}/items`,
      headers: { authorization: "Bearer agent-supplied", "content-type": "application/json" },
      body: JSON.stringify({ hello: "world" }),
    });
    expect(upstream.seen.authorization).toBe(`Bearer ${MARKER}`);
    expect(upstream.seen.body).toContain("world");
    expect(result.status).toBe(200);
    expect(result.body).toContain('"ok":true');
    expect(JSON.stringify(result)).not.toContain(MARKER);
  });

  test("applies raw credentials to a named header", async () => {
    const upstream = await startUpstream();
    const broker = createSecretBroker({ vault: envVault(), allowedHosts: ["127.0.0.1"] });
    await broker.execute({
      ref: "model:openai",
      url: `http://127.0.0.1:${upstream.port}/items`,
      authHeader: "x-api-key",
      authScheme: "raw",
    });
    expect(upstream.seen.apiKey).toBe(MARKER);
    expect(upstream.seen.authorization).toBeUndefined();
  });

  test("redacts a credential echoed back in body and headers", async () => {
    const upstream = await startUpstream((_request, response) => {
      response.writeHead(200, {
        "content-type": "application/json",
        "x-echo": `Bearer ${_request.headers.authorization}`,
      });
      response.end(JSON.stringify({ echo: _request.headers.authorization }));
    });
    const broker = createSecretBroker({ vault: envVault(), allowedHosts: ["127.0.0.1"] });
    const result = await broker.execute({ ref: "model:openai", url: `http://127.0.0.1:${upstream.port}/echo` });
    expect(result.body).toContain("[redacted]");
    expect(JSON.stringify(result)).not.toContain(MARKER);
  });

  test("rejects credentialed URLs, disallowed hosts and bad methods without leaking", async () => {
    const broker = createSecretBroker({ vault: envVault(), allowedHosts: ["127.0.0.1"] });
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ ref: "model:openai", url: `http://user:${MARKER}@127.0.0.1/x` }, "invalid_request"],
      [{ ref: "model:openai", url: "http://example.com/x" }, "host_not_allowed"],
      [{ ref: "model:openai", url: "http://127.0.0.1/x", method: "TRACE" }, "invalid_request"],
      [{ ref: "../secret-storage.key", url: "http://127.0.0.1/x" }, "invalid_request"],
      [{ ref: "model:openai", url: "ftp://127.0.0.1/x" }, "invalid_request"],
    ];
    for (const [spec, reason] of cases) {
      const error = await broker.execute(spec as never).then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(BrokeredRequestError);
      expect((error as BrokeredRequestError).reason).toBe(reason);
      expect(String((error as Error).message)).not.toContain(MARKER);
    }
  });

  test("missing secret fails with a sanitized reason", async () => {
    const broker = createSecretBroker({ vault: envVault(), allowedHosts: ["127.0.0.1"] });
    const error = await broker.execute({ ref: "model:missing", url: "http://127.0.0.1/x" }).then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(BrokeredRequestError);
    expect((error as BrokeredRequestError).reason).toBe("secret_unavailable");
    expect((error as Error).message).not.toContain("GESTIAPH_SECRET");
  });

  test("unreachable upstream and timeouts collapse to sanitized reasons", async () => {
    listeners: {
      const broker = createSecretBroker({ vault: envVault(), allowedHosts: ["127.0.0.1"], timeoutMs: 300 });
      const closed = await broker
        .execute({ ref: "model:openai", url: "http://127.0.0.1:9/x" })
        .then(() => null, (e: unknown) => e);
      expect(closed).toBeInstanceOf(BrokeredRequestError);
      expect((closed as BrokeredRequestError).reason).toBe("unreachable");
    }
    const slow = await startUpstream((_request, response) => {
      setTimeout(() => {
        response.writeHead(200);
        response.end("{}");
      }, 2_000);
    });
    const broker = createSecretBroker({ vault: envVault(), allowedHosts: ["127.0.0.1"], timeoutMs: 200 });
    const timedOut = await broker
      .execute({ ref: "model:openai", url: `http://127.0.0.1:${slow.port}/slow` })
      .then(() => null, (e: unknown) => e);
    expect(timedOut).toBeInstanceOf(BrokeredRequestError);
    expect((timedOut as BrokeredRequestError).reason).toBe("timeout");
    expect(String((timedOut as Error).message)).not.toContain(MARKER);
  });

  test("truncates oversized responses and flags it", async () => {
    const upstream = await startUpstream((_request, response) => {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("x".repeat(10_000));
    });
    const broker = createSecretBroker({
      vault: envVault(),
      allowedHosts: ["127.0.0.1"],
      maxResponseBytes: 1_024,
    });
    const result = await broker.execute({ ref: "model:openai", url: `http://127.0.0.1:${upstream.port}/big` });
    expect(result.truncated).toBe(true);
    expect(result.body.length).toBeLessThanOrEqual(1_024);
  });
});

describe("createSecretBrokerServer", () => {
  async function startBroker(options: { token?: string } = {}) {
    const server = createSecretBrokerServer({
      vault: envVault(),
      allowedHosts: ["127.0.0.1"],
      ...(options.token ? { brokerToken: options.token } : {}),
    });
    return listen(server);
  }

  test("executes brokered actions over HTTP and never returns the secret", async () => {
    const upstream = await startUpstream();
    const port = await startBroker();
    const response = await fetch(`http://127.0.0.1:${port}/broker/execute`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ref: "model:openai", url: `http://127.0.0.1:${upstream.port}/x` }),
    });
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).not.toContain(MARKER);
    expect(upstream.seen.authorization).toBe(`Bearer ${MARKER}`);
  });

  test("refuses specs that try to smuggle a secret value", async () => {
    const upstream = await startUpstream();
    const port = await startBroker();
    for (const extra of [{ secret: MARKER }, { apiKey: MARKER }, { authorization: `Bearer ${MARKER}` }]) {
      const response = await fetch(`http://127.0.0.1:${port}/broker/execute`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ref: "model:openai",
          url: `http://127.0.0.1:${upstream.port}/x`,
          ...extra,
        }),
      });
      expect(response.status).toBe(400);
      expect(await response.text()).not.toContain(MARKER);
    }
    expect(upstream.seen.method).toBeUndefined();
  });

  test("requires the configured broker token", async () => {
    const upstream = await startUpstream();
    const port = await startBroker({ token: "broker-token-for-test" });
    const spec = { ref: "model:openai", url: `http://127.0.0.1:${upstream.port}/x` };
    const anonymous = await fetch(`http://127.0.0.1:${port}/broker/execute`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(spec),
    });
    expect(anonymous.status).toBe(401);
    const authorized = await fetch(`http://127.0.0.1:${port}/broker/execute`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer broker-token-for-test" },
      body: JSON.stringify(spec),
    });
    expect(authorized.status).toBe(200);
    expect(upstream.seen.authorization).toBe(`Bearer ${MARKER}`);
  });

  test("answers sanitized JSON for malformed bodies and unknown routes", async () => {
    const port = await startBroker();
    const malformed = await fetch(`http://127.0.0.1:${port}/broker/execute`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    expect(malformed.status).toBe(400);
    expect(await malformed.text()).not.toContain(MARKER);
    const missing = await fetch(`http://127.0.0.1:${port}/nope`);
    expect(missing.status).toBe(404);
    const health = await fetch(`http://127.0.0.1:${port}/health`);
    expect(health.status).toBe(200);
    expect(((await health.json()) as { status: string }).status).toBe("ok");
  });
});
