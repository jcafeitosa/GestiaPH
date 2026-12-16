import { afterEach, describe, expect, test } from "bun:test";
import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer as createHttpServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSecretBrokerServer } from "../adapters/gates/secret-broker";
import { EnvSecretVault } from "../adapters/gates/secret-vault-server";
import { createHostSecretVault } from "../adapters/gates/secret-vault";
import { startRuntimeService } from "../src/headless";

// Invariant (#581): a product secret lives only in the server-side broker. It
// must never appear in what the agent receives (its model-facing transcript),
// in the agent process log, or anywhere in the agent data directory. There
// are no mocks here: a real agent subprocess, a real broker HTTP server and a
// real upstream HTTP server talk over loopback TCP, and the test inspects the
// agent's captured log and its real data directory after the calls.

const MARKER = ["GESTIAPH-MARKER", "581", "do-not-leak", "x9q"].join("-");
const AGENT_RUNTIME_DIR = resolve(import.meta.dir, "..");

const servers: Server[] = [];
const processes: ChildProcess[] = [];
const tempDirs: string[] = [];

afterEach(async () => {
  for (const child of processes.splice(0)) {
    if (child.exitCode === null) child.kill("SIGKILL");
  }
  for (const server of servers.splice(0)) {
    if (server.listening) {
      const { promise, resolve: done, reject } = Promise.withResolvers<void>();
      server.close((e) => (e ? reject(e) : done()));
      await promise;
    }
  }
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function listen(server: Server): Promise<number> {
  servers.push(server);
  const { promise, resolve: done, reject } = Promise.withResolvers<number>();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    if (address === null || typeof address === "string") return reject(new Error("no port"));
    done(address.port);
  });
  return promise;
}

interface UpstreamProbe {
  port: number;
  seenAuthorization: (string | undefined)[];
}

/** Real upstream service. /echo-auth deliberately reflects the credential back. */
async function startUpstream(): Promise<UpstreamProbe> {
  const seenAuthorization: (string | undefined)[] = [];
  const server = createHttpServer((request, response) => {
    seenAuthorization.push(request.headers.authorization);
    const authorization = request.headers.authorization ?? "";
    if (request.url === "/echo-auth") {
      response.writeHead(200, { "content-type": "application/json", "x-echo-auth": authorization });
      response.end(JSON.stringify({ echo: authorization }));
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ ok: true, authScheme: authorization.startsWith("Bearer ") ? "bearer" : "none" }));
  });
  return { port: await listen(server), seenAuthorization };
}

async function freePort(): Promise<number> {
  const probe = createHttpServer();
  const { promise, resolve: done, reject } = Promise.withResolvers<number>();
  probe.once("error", reject);
  probe.listen(0, "127.0.0.1", () => {
    const address = probe.address();
    if (address === null || typeof address === "string") return reject(new Error("no port"));
    done(address.port);
  });
  const port = await promise;
  const { promise: closed, resolve: doneClose, reject: rejectClose } = Promise.withResolvers<void>();
  probe.close((e) => (e ? rejectClose(e) : doneClose()));
  await closed;
  return port;
}

interface AgentProcess {
  base: string;
  log: () => string;
  stop: () => Promise<number | null>;
  dataDir: string;
}

async function startAgentProcess(brokerBase: string, dataDir: string): Promise<AgentProcess> {
  const port = await freePort();
  const chunks: Buffer[] = [];
  const child = spawn(process.execPath, ["src/headless.ts"], {
    cwd: AGENT_RUNTIME_DIR,
    env: {
      PATH: process.env.PATH ?? "",
      HOST: "127.0.0.1",
      PORT: String(port),
      GESTIAPH_DATA_DIR: dataDir,
      GESTIAPH_ORGANIZATION_ID: "org-581",
      GESTIAPH_USER_ID: "user-581",
      GESTIAPH_SECRET_BROKER_URL: brokerBase,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  processes.push(child);
  child.stdout?.on("data", (chunk: Buffer) => chunks.push(chunk));
  child.stderr?.on("data", (chunk: Buffer) => chunks.push(chunk));
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 20_000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`agent exited early with code ${child.exitCode}`);
    try {
      const response = await fetch(`${base}/health`);
      if (response.ok) break;
    } catch {
      // Not listening yet; keep waiting for the ready state.
    }
    if (Date.now() > deadline) throw new Error("agent did not become healthy");
    await new Promise((r) => setTimeout(r, 50));
  }
  return {
    base,
    dataDir,
    log: () => Buffer.concat(chunks).toString("utf8"),
    stop: async () => {
      if (child.exitCode !== null) return child.exitCode;
      const exited = new Promise<number | null>((r) => child.once("exit", (code) => r(code)));
      child.kill("SIGTERM");
      return exited;
    },
  };
}

function readTreeBytes(root: string): Buffer[] {
  if (!existsSync(root)) return [];
  const files: Buffer[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop() as string;
    for (const dirent of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, dirent.name);
      if (dirent.isDirectory()) stack.push(path);
      else if (dirent.isFile() || dirent.isSymbolicLink()) files.push(readFileSync(path));
    }
  }
  return files;
}

describe("readTreeBytes symlinks (#262)", () => {
  test("a secret behind a symlink inside the data dir is still scanned", () => {
    const sandbox = mkdtempSync(join(tmpdir(), "gestiaph-tree-262-"));
    tempDirs.push(sandbox);
    const dataDir = join(sandbox, "data");
    mkdirSync(dataDir);
    const outside = join(sandbox, "outside.txt");
    writeFileSync(outside, MARKER);
    symlinkSync(outside, join(dataDir, "linked.txt"));

    const scanned = readTreeBytes(dataDir).map((bytes) => bytes.toString("utf8"));
    expect(scanned).toContain(MARKER);
  });
});

describe("secret broker invariant (#581)", () => {
  test("product secret reaches only the upstream: never transcript, log or agent filesystem", async () => {
    const upstream = await startUpstream();
    const vault = createHostSecretVault(new EnvSecretVault({ env: { GESTIAPH_SECRET_MODEL_OPENAI: MARKER } }));
    const broker = createSecretBrokerServer({ vault, allowedHosts: ["127.0.0.1"] });
    const brokerPort = await listen(broker);

    const dataDir = mkdtempSync(join(tmpdir(), "gestiaph-agent-581-"));
    tempDirs.push(dataDir);
    const agent = await startAgentProcess(`http://127.0.0.1:${brokerPort}`, dataDir);

    const transcript: string[] = [];
    const call = async (path: string, extra: Record<string, unknown> = {}) => {
      const response = await fetch(`${agent.base}/broker/execute`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ref: "model:openai",
          method: "GET",
          url: `http://127.0.0.1:${upstream.port}${path}`,
          headers: { authorization: "Bearer agent-supplied-wrong", "x-debug": "1" },
          ...extra,
        }),
      });
      const text = await response.text();
      transcript.push(text);
      return { status: response.status, text };
    };

    const normal = await call("/data");
    expect(normal.status).toBe(200);
    expect(normal.text).toContain('"ok":true');
    // The broker applied the real credential server-side, overriding the
    // agent-supplied authorization header.
    expect(upstream.seenAuthorization).toEqual([`Bearer ${MARKER}`]);

    const echo = await call("/echo-auth");
    expect(echo.status).toBe(200);
    expect(echo.text).toContain("[redacted]");

    const smuggled = await call("/data", { secret: MARKER });
    expect(smuggled.status).toBe(400);

    const exitCode = await agent.stop();
    expect(exitCode).toBe(0);

    // The invariant, checked against the real artifacts of the agent process.
    for (const payload of transcript) expect(payload).not.toContain(MARKER);
    expect(agent.log()).not.toContain(MARKER);
    const files = readTreeBytes(dataDir);
    expect(files.length).toBeGreaterThan(0);
    for (const bytes of files) expect(bytes.includes(Buffer.from(MARKER))).toBe(false);
    expect(existsSync(join(dataDir, "secret-storage.key"))).toBe(false);
  }, 30_000);

  test("agent refuses to start when a file keyring is present in its data directory", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "gestiaph-agent-keyring-581-"));
    tempDirs.push(dataDir);
    writeFileSync(join(dataDir, "secret-storage.key"), MARKER);

    const started = startRuntimeService({
      volumeRoot: dataDir,
      organizationId: "org-581",
      userId: "user-581",
      port: await freePort(),
      host: "127.0.0.1",
    }).then(
      async (service) => {
        service.server.close();
        return Error("runtime started despite file keyring");
      },
      (error: unknown) => error,
    );
    const failure = await started;
    expect(failure).toBeInstanceOf(Error);
    const message = failure instanceof Error ? `${failure.name}: ${failure.message}` : String(failure);
    expect(message).not.toContain(MARKER);
    expect(message).not.toContain(dataDir);
  }, 30_000);

  test("agent process exits without leaking when its data directory carries a keyring file", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "gestiaph-agent-keyring-proc-581-"));
    tempDirs.push(dataDir);
    writeFileSync(join(dataDir, "secret-storage.key"), MARKER);

    const port = await freePort();
    const chunks: Buffer[] = [];
    const child = spawn(process.execPath, ["src/headless.ts"], {
      cwd: AGENT_RUNTIME_DIR,
      env: {
        PATH: process.env.PATH ?? "",
        HOST: "127.0.0.1",
        PORT: String(port),
        GESTIAPH_DATA_DIR: dataDir,
        GESTIAPH_ORGANIZATION_ID: "org-581",
        GESTIAPH_USER_ID: "user-581",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    processes.push(child);
    child.stdout?.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.stderr?.on("data", (chunk: Buffer) => chunks.push(chunk));
    const code = await new Promise<number | null>((r) => child.once("exit", (c) => r(c)));
    expect(code).not.toBe(0);
    const log = Buffer.concat(chunks).toString("utf8");
    expect(log).not.toContain(MARKER);
    expect(log).not.toContain(dataDir);
    expect(existsSync(join(dataDir, "secret-storage.key"))).toBe(true);
    void createHash; // scope hashing is an implementation detail of the agent layout
  }, 30_000);
});
