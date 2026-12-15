import { afterEach, describe, expect, it } from "bun:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AgentSummary } from "../upstream/packages/contracts/src/ipc-agents";
import { type RuntimeService, startRuntimeService } from "./headless";

interface TestRuntime extends RuntimeService {
  volumeRoot: string;
}

const roots: string[] = [];
const running: TestRuntime[] = [];
const occupiedServers: Server[] = [];

afterEach(async () => {
  for (const server of occupiedServers.splice(0)) {
    if (server.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  }
  for (const runtime of running.splice(0)) {
    if (runtime.server.listening) {
      const closed = once(runtime.server, "close");
      runtime.server.close();
      await closed;
    } else {
      runtime.database.close();
    }
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function createRoot() {
  const root = await mkdtemp(join(tmpdir(), "gestiaph-runtime-startup-"));
  roots.push(root);
  return root;
}

async function reserveLoopbackPort(): Promise<{ port: number; server: Server }> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("Failed to reserve a TCP port.");
  occupiedServers.push(server);
  return { port: address.port, server };
}

function runHeadless(env: NodeJS.ProcessEnv): Promise<{ code: number | null; output: string }> {
  const child = spawn(process.execPath, [fileURLToPath(new URL("./headless.ts", import.meta.url))], {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => (output += chunk));
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => (output += chunk));
  return new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve({ code, output }));
  });
}

async function createRuntime(organizationId: string, userId: string, volumeRoot?: string) {
  const selectedVolumeRoot = volumeRoot ?? (await mkdtemp(join(tmpdir(), "gestiaph-agent-runtime-")));
  if (volumeRoot === undefined) roots.push(selectedVolumeRoot);
  const runtime = await startRuntimeService({
    port: 0,
    host: "127.0.0.1",
    volumeRoot: selectedVolumeRoot,
    organizationId,
    userId,
  });
  const testRuntime = { ...runtime, volumeRoot: selectedVolumeRoot };
  running.push(testRuntime);
  if (!runtime.server.listening) await once(runtime.server, "listening");
  return testRuntime;
}

function syntheticAgent(name: string): AgentSummary {
  return {
    id: "agent-synthetic",
    name,
    title: "Synthetic test agent",
    description: "Local SQLite lifecycle fixture",
    notifications: false,
    provider: "codex",
    model: "gpt-6-luna",
    reasoningEffort: "low",
    threadId: null,
    workspacePath: "/tmp/gestiaph-synthetic-agent",
    preview: "",
    updatedAt: null,
    avatarSeed: "synthetic",
    avatarHue: null,
    avatarUrl: null,
  };
}

describe("headless runtime startup failures", () => {
  it("rejects an occupied port and logs only a sanitized error", async () => {
    const { port } = await reserveLoopbackPort();
    const volumeRoot = await createRoot();
    const result = await runHeadless({
      HOST: "127.0.0.1",
      PORT: String(port),
      GESTIAPH_DATA_DIR: volumeRoot,
      GESTIAPH_ORGANIZATION_ID: "org-port-conflict",
      GESTIAPH_USER_ID: "user-port-conflict",
    });

    expect(result.code).toBe(1);
    expect(result.output).toContain("Headless runtime failed to start (HTTP listen failed (EADDRINUSE)).");
    expect(result.output).not.toContain("Headless runtime ready.");
    expect(result.output).not.toContain(volumeRoot);
  });

  it("rejects SQLite initialization errors without leaking paths into logs", async () => {
    const parent = await createRoot();
    const invalidRoot = join(parent, "not-a-directory");
    await writeFile(invalidRoot, "not a directory");
    const result = await runHeadless({
      HOST: "127.0.0.1",
      GESTIAPH_DATA_DIR: invalidRoot,
      GESTIAPH_ORGANIZATION_ID: "org-init-failure",
      GESTIAPH_USER_ID: "user-init-failure",
    });

    expect(result.code).toBe(1);
    expect(result.output).toMatch(
      /Headless runtime failed to start \(SQLite initialization failed \([A-Z][A-Z0-9_]*\)\)\./,
    );
    expect(result.output).not.toContain(invalidRoot);
  });

  it("rejects empty organization or user scope before starting", async () => {
    const volumeRoot = await createRoot();
    for (const [organizationId, userId] of [
      [" ", "user-empty-org"],
      ["org-empty-user", " "],
    ]) {
      await expect(
        startRuntimeService({
          volumeRoot,
          organizationId,
          userId,
          port: 0,
          host: "127.0.0.1",
        }),
      ).rejects.toThrow("Runtime organization and user IDs are required.");
    }
  });
});

describe("headless runtime SQLite lifecycle", () => {
  it("persists agent state across server shutdown and volume reopen", async () => {
    const initial = await createRuntime("org-restart", "user-restart");
    const expectedPath = initial.database.path;
    const agent = syntheticAgent("Persisted synthetic agent");
    initial.database.replaceAgents("test:agent-created", [agent], "agent.created");
    expect(initial.database.listAgents()).toEqual([agent]);

    const closed = once(initial.server, "close");
    initial.server.close();
    await closed;
    running.splice(running.indexOf(initial), 1);
    expect(() => initial.database.connection).toThrow("GestiaPH database is not initialized.");

    const reopened = await startRuntimeService({
      port: 0,
      host: "127.0.0.1",
      volumeRoot: initial.volumeRoot,
      organizationId: "org-restart",
      userId: "user-restart",
    });
    running.push({ ...reopened, volumeRoot: initial.volumeRoot });
    if (!reopened.server.listening) await once(reopened.server, "listening");
    expect(reopened.database.path).toBe(expectedPath);
    expect(reopened.database.listAgents()).toEqual([agent]);
  });

  it("isolates SQLite state by both organization and user", async () => {
    const volumeRoot = await mkdtemp(join(tmpdir(), "gestiaph-agent-runtime-scopes-"));
    roots.push(volumeRoot);
    const scopes = [
      await createRuntime("org-a", "user-1", volumeRoot),
      await createRuntime("org-a", "user-2", volumeRoot),
      await createRuntime("org-b", "user-1", volumeRoot),
      await createRuntime("org-b", "user-2", volumeRoot),
    ];

    expect(new Set(scopes.map(({ database }) => database.path)).size).toBe(4);

    for (const scope of scopes) expect(scope.database.listAgents()).toEqual([]);

    const expectedAgents: AgentSummary[][] = scopes.map(() => []);
    for (const [index, scope] of scopes.entries()) {
      const agent = syntheticAgent(`Scope ${index}`);
      scope.database.replaceAgents(`test:agent-created:${index}`, [agent], "agent.created");
      expectedAgents[index] = [agent];
      for (const [otherIndex, other] of scopes.entries()) {
        expect(other.database.listAgents()).toEqual(expectedAgents[otherIndex]);
      }
    }
  });
});
