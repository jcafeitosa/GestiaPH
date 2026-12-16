// #1043: the production switch takes the target coproperty from the body. With a valid Better Auth session and
// no X-Coproperty-Id header (the client has no active coproperty yet), the switch must not answer
// 400 missing_coproperty_id. The session module is mocked, and the child process runs with dev auth off.
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";

const apiRoot = resolve(import.meta.dir, "../..");
const appModule = resolve(import.meta.dir, "../app.ts");
const runtimeModule = resolve(import.meta.dir, "../db/runtime.ts");
const sessionModule = resolve(import.meta.dir, "../auth/session.ts");

const PROBE = `
const { mock } = await import("bun:test");
const realSession = await import(${JSON.stringify(sessionModule)});
if (process.env.PROBE_MOCK_SESSION === "1") mock.module(${JSON.stringify(sessionModule)}, () => ({
  ...realSession,
  getSessionForRequest: async () => ({ user: { id: "00000000-0000-4000-8000-0000000000aa", twoFactorEnabled: false }, session: { token: "t" } }),
}));
const { markBunTestRuntime } = await import(${JSON.stringify(runtimeModule)});
markBunTestRuntime();
const { createApp } = await import(${JSON.stringify(appModule)});
const app = createApp();
const res = await app.handle(new Request("http://localhost/v1/session/active-coproperty", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ coproperty_id: "0195f3a0-0000-4000-8000-000000000001" }),
}));
console.log("RESULT " + JSON.stringify({ status: res.status, body: await res.text() }));
process.exit(0);
`;

async function runProbe({ mockSession = true }: { mockSession?: boolean } = {}) {
  const env: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "NODE_ENV" && key !== "APP_ENV" && key !== "GESTIAPH_E0_DEV_AUTH") {
      env[key] = value;
    }
  }
  env.NODE_ENV = "test";
  env.PROBE_MOCK_SESSION = mockSession ? "1" : "0";
  const proc = Bun.spawn([process.execPath, "-e", PROBE], { cwd: apiRoot, env, stdout: "pipe", stderr: "pipe" });
  const [stdout, exitCode] = await Promise.all([new Response(proc.stdout).text(), proc.exited]);
  return { stdout, exitCode };
}

describe("active-coproperty switch in production mode (#1043)", () => {
  test("a session without X-Coproperty-Id is not refused as missing header", async () => {
    const { stdout, exitCode } = await runProbe();
    expect(exitCode).toBe(0);
    const line = stdout.split("\n").find((l) => l.startsWith("RESULT ")) ?? "RESULT {}";
    const out = JSON.parse(line.slice("RESULT ".length)) as { status: number; body: string };
    expect(out.body).not.toContain("missing_coproperty_id");
    // The bug answered 400 here. Without a database the fixed path fails later, never with 400.
    expect(out.status).not.toBe(400);
  });

  test("without a session the switch answers 401 unauthenticated", async () => {
    const { stdout, exitCode } = await runProbe({ mockSession: false });
    expect(exitCode).toBe(0);
    const line = stdout.split("\n").find((l) => l.startsWith("RESULT ")) ?? "RESULT {}";
    const out = JSON.parse(line.slice("RESULT ".length)) as { status: number; body: string };
    expect(out.status).toBe(401);
    expect(out.body).toContain("unauthenticated");
  });
});
