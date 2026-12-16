// #1043: the production switch takes the target coproperty from the body. With a valid Better Auth session and
// no X-Coproperty-Id header (the client has no active coproperty yet), the switch must not answer
// 400 missing_coproperty_id. The session module and the membership lookup are mocked, and the child process
// runs with dev auth off. No database is needed: a non-member gets 403 forbiddenCoproperty before any tenant write.
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";

const apiRoot = resolve(import.meta.dir, "../..");
const appModule = resolve(import.meta.dir, "../app.ts");
const runtimeModule = resolve(import.meta.dir, "../db/runtime.ts");
const sessionModule = resolve(import.meta.dir, "../auth/session.ts");
const guardModule = resolve(import.meta.dir, "./guard.ts");

const PROBE = `
const { mock } = await import("bun:test");
const realSession = await import(${JSON.stringify(sessionModule)});
const realGuard = await import(${JSON.stringify(guardModule)});
if (process.env.PROBE_MOCK_SESSION === "1") {
  mock.module(${JSON.stringify(sessionModule)}, () => ({
    ...realSession,
    getSessionForRequest: async () => ({ user: { id: "00000000-0000-4000-8000-0000000000aa", twoFactorEnabled: false }, session: { token: "t" } }),
  }));
  // Non-member: no ACTIVE coproperty_management link, so the switch must answer 403 before touching the tenant DB.
  mock.module(${JSON.stringify(guardModule)}, () => ({
    ...realGuard,
    findDbMembership: async () => null,
  }));
}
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

async function probeResult(options?: { mockSession?: boolean }) {
  const { stdout, exitCode } = await runProbe(options);
  expect(exitCode).toBe(0);
  const line = stdout.split("\n").find((l) => l.startsWith("RESULT ")) ?? "RESULT {}";
  return JSON.parse(line.slice("RESULT ".length)) as { status: number; body: string };
}

describe("active-coproperty switch in production mode (#1043)", () => {
  test("a session without X-Coproperty-Id reaches the membership check and a non-member gets 403, not missing_coproperty_id", async () => {
    const out = await probeResult();
    expect(out.body).not.toContain("missing_coproperty_id");
    expect(out.status).toBe(403);
    expect(out.body).toContain("forbidden_coproperty");
  });

  test("without a session the switch answers 401 unauthenticated", async () => {
    const out = await probeResult({ mockSession: false });
    expect(out.status).toBe(401);
    expect(out.body).toContain("unauthenticated");
  });
});
