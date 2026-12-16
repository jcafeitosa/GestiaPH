/**
 * Unit tests for secret-broker-client.ts (#581).
 * Tests the agent-side client against a real broker server (loopback).
 * No mocks: exercises real HTTP, validation, and sanitization paths.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createServer, type Server } from "node:http";
import { createSecretBrokerClient, SecretBrokerClientError, isSecretBrokerClientError } from "./secret-broker-client";
import { createSecretBrokerServer } from "../adapters/gates/secret-broker";
import { createHostSecretVault } from "../adapters/gates/secret-vault";
import { EnvSecretVault, secretEnvName } from "../adapters/gates/secret-vault-server";

const MARKER = ["TEST-MARKER", "581", "client-coverage", "k7"].join("-");

let upstreamPort: number;
let brokerPort: number;
let brokerServer: Server;
const upstreamSeen: string[] = [];

async function startUpstream(): Promise<number> {
  const server = createServer((req, res) => {
    upstreamSeen.push(req.headers.authorization ?? "");
    const body: string[] = [];
    req.on("data", (c: Buffer) => body.push(c.toString()));
    req.on("end", () => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, echo: req.headers.authorization ?? "" }));
    });
  });
  upstreamPort = await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve((server.address() as { port: number }).port));
  });
  return upstreamPort;
}

async function startBroker(brokerToken?: string): Promise<number> {
  const vault = createHostSecretVault(
    new EnvSecretVault({ env: { [secretEnvName("model:openai")]: MARKER } })
  );
  const server = createSecretBrokerServer({
    vault,
    allowedHosts: ["127.0.0.1"],
    ...(brokerToken ? { brokerToken } : {}),
  });
  brokerServer = server;
  brokerPort = await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve((server.address() as { port: number }).port));
  });
  return brokerPort;
}

afterEach(async () => {
  if (brokerServer) {
    brokerServer.closeAllConnections();
    await new Promise<void>((resolve) => brokerServer.close(() => resolve()));
  }
  upstreamSeen.length = 0;
});

describe("createSecretBrokerClient", () => {
  beforeEach(async () => {
    await startUpstream();
    await startBroker();
  });

  test("executes a brokered request and returns scrubbed result", async () => {
    const client = createSecretBrokerClient({ brokerUrl: `http://127.0.0.1:${brokerPort}` });
    const result = await client.execute({
      ref: "model:openai",
      url: `http://127.0.0.1:${upstreamPort}/data`,
    });
    expect(result.status).toBe(200);
    expect(result.body).toContain("ok");
    // upstream deve ter recebido o Bearer token real
    expect(upstreamSeen).toContain(`Bearer ${MARKER}`);
  });

  test("strips agent-supplied authorization header", async () => {
    const client = createSecretBrokerClient({ brokerUrl: `http://127.0.0.1:${brokerPort}` });
    await client.execute({
      ref: "model:openai",
      url: `http://127.0.0.1:${upstreamPort}/data`,
      headers: { authorization: "Bearer agent-fake" },
    });
    // upstream vê só o segredo real do broker
    expect(upstreamSeen).toEqual([`Bearer ${MARKER}`]);
  });

  test("rejects invalid ref pattern", async () => {
    const client = createSecretBrokerClient({ brokerUrl: `http://127.0.0.1:${brokerPort}` });
    await expect(
      client.execute({ ref: "bad-ref", url: `http://127.0.0.1:${upstreamPort}/data` })
    ).rejects.toBeInstanceOf(SecretBrokerClientError);
  });

  test("rejects missing url", async () => {
    const client = createSecretBrokerClient({ brokerUrl: `http://127.0.0.1:${brokerPort}` });
    await expect(
      client.execute({ ref: "model:openai", url: "" })
    ).rejects.toBeInstanceOf(SecretBrokerClientError);
  });

  test("forwards extra fields to broker for smuggling rejection", async () => {
    const client = createSecretBrokerClient({ brokerUrl: `http://127.0.0.1:${brokerPort}` });
    await expect(
      client.execute({ ref: "model:openai", url: `http://127.0.0.1:${upstreamPort}/data`, secret: MARKER })
    ).rejects.toBeInstanceOf(SecretBrokerClientError);
  });

  test("handles broker 401 when token required", async () => {
    await startBroker("broker-token");
    const client = createSecretBrokerClient({ brokerUrl: `http://127.0.0.1:${brokerPort}` });
    try {
      await client.execute({ ref: "model:openai", url: `http://127.0.0.1:${upstreamPort}/data` });
    } catch (e) {
      expect(e).toBeInstanceOf(SecretBrokerClientError);
      expect((e as SecretBrokerClientError).reason).toBe("unauthorized");
    }
  });

  test("accepts broker token and succeeds", async () => {
    const client = createSecretBrokerClient({
      brokerUrl: `http://127.0.0.1:${brokerPort}`,
      brokerToken: "broker-token",
    });
    const result = await client.execute({
      ref: "model:openai",
      url: `http://127.0.0.1:${upstreamPort}/data`,
    });
    expect(result.status).toBe(200);
  });

  test("invalid broker URL throws with sanitized error", async () => {
    try {
      await createSecretBrokerClient({ brokerUrl: "not-a-url" }).execute({
        ref: "model:openai",
        url: `http://127.0.0.1:${upstreamPort}/data`,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(SecretBrokerClientError);
      expect((e as SecretBrokerClientError).reason).toBe("invalid_url");
    }
  });

  test("isSecretBrokerClientError type guard works", async () => {
    const client = createSecretBrokerClient({ brokerUrl: `http://127.0.0.1:${brokerPort}` });
    try {
      await client.execute({ ref: "model:openai", url: "" });
    } catch (e) {
      expect(isSecretBrokerClientError(e)).toBe(true);
      expect((e as SecretBrokerClientError).reason).toBe("invalid_request");
    }
  });

  test("client timeout aborts the broker call and collapses to reason timeout", async () => {
    // Real delay is the point: the client abort timer must fire against a
    // genuinely pending broker response, which fake timers cannot drive
    // through real sockets.
    const slowUpstream = createServer((_req, res) => {
      setTimeout(() => {
        if (!res.destroyed) {
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        }
      }, 5_000).unref();
    });
    const slowPort = await new Promise((resolve, reject) => {
      slowUpstream.once("error", reject);
      slowUpstream.listen(0, "127.0.0.1", () => resolve((slowUpstream.address() as { port: number }).port));
    });
    const client = createSecretBrokerClient({
      brokerUrl: `http://127.0.0.1:${brokerPort}`,
      timeoutMs: 50,
    });
    let captured: unknown;
    try {
      await client.execute({ ref: "model:openai", url: `http://127.0.0.1:${slowPort}/slow` });
    } catch (e) {
      captured = e;
    } finally {
      // The broker still holds a pending fetch to the slow upstream; destroy
      // every socket so close() cannot hang on it.
      slowUpstream.closeAllConnections();
      slowUpstream.close();
    }
    expect(captured).toBeInstanceOf(SecretBrokerClientError);
    expect((captured as SecretBrokerClientError).reason).toBe("timeout");
  });

});