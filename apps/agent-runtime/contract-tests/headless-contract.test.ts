import { afterEach, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { once } from "node:events";
import { startHeadlessService } from "../src/headless";

// Public contract of the headless build: the HTTP surface that the platform
// relies on (health probe, browser routes disabled, JSON 404 fallback).
// Each test starts the service on an ephemeral loopback port and closes it.

let server: Server | undefined;

async function start(): Promise<string> {
  server = startHeadlessService(0, "127.0.0.1");
  if (!server.listening) await once(server, "listening");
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
});

describe("headless agent runtime contract", () => {
  it("GET /health answers 200 with the headless status payload", async () => {
    const base = await start();

    const response = await fetch(`${base}/health`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ status: "ok", runtime: "headless" });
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
