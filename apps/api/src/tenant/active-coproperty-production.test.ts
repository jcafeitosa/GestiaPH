// #1043: the production switch takes the target coproperty from the body. With a valid Better Auth session and
// no X-Coproperty-Id header (the client has no active coproperty yet), the switch must not answer
// 400 missingCopropertyHeader. The session, membership lookup, tenant transaction and audit writer are mocked, and
// the child process runs with dev auth off. No database is needed.
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";

const apiRoot = resolve(import.meta.dir, "../..");
const appModule = resolve(import.meta.dir, "../app.ts");
const runtimeModule = resolve(import.meta.dir, "../db/runtime.ts");
const sessionModule = resolve(import.meta.dir, "../auth/session.ts");
const guardModule = resolve(import.meta.dir, "./guard.ts");
const rlsModule = resolve(import.meta.dir, "./rls.ts");
const auditModule = resolve(import.meta.dir, "./audit.ts");

const PROBE = `
const { mock } = await import("bun:test");
const realSession = await import(${JSON.stringify(sessionModule)});
const realGuard = await import(${JSON.stringify(guardModule)});
const realRls = await import(${JSON.stringify(rlsModule)});
const realAudit = await import(${JSON.stringify(auditModule)});
const auditCalls = [];
const CASE = process.env.PROBE_CASE;
if (CASE !== "nosession") {
  mock.module(${JSON.stringify(sessionModule)}, () => ({
    ...realSession,
    getSessionForRequest: async () => ({ user: { id: "00000000-0000-4000-8000-0000000000aa", twoFactorEnabled: false }, session: { token: "t" } }),
  }));
}
if (CASE === "member" || CASE === "non_member") {
  mock.module(${JSON.stringify(guardModule)}, () => ({
    ...realGuard,
    findDbMembership: async () => (process.env.PROBE_CASE === "member" ? { managementCompanyId: "00000000-0000-4000-8000-0000000000bb" } : null),
  }));
}
if (CASE === "member" || CASE === "non_member") {
  // Fake transaction: the handler reads countryCode from coproperties and writes one audit row through recordAccessAudit.
  // The non-member case installs the same capture so "zero audit rows" is observed, not assumed.
  const fakeTx = {
    select: () => ({ from: () => ({ where: () => ({ limit: async () => [{ countryCode: "CO" }] }) }) }),
  };
  mock.module(${JSON.stringify(rlsModule)}, () => ({
    ...realRls,
    withTenantContext: async (_ctx, fn) => fn(fakeTx),
  }));
  mock.module(${JSON.stringify(auditModule)}, () => ({
    ...realAudit,
    recordAccessAudit: async (_tx, row) => { auditCalls.push(row); },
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
console.log("RESULT " + JSON.stringify({ status: res.status, body: await res.text(), audit: auditCalls }));
process.exit(0);
`;

async function runProbe(probeCase: "member" | "non_member" | "nosession") {
  const env: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "NODE_ENV" && key !== "APP_ENV" && key !== "GESTIAPH_E0_DEV_AUTH") {
      env[key] = value;
    }
  }
  env.NODE_ENV = "test";
  env.PROBE_CASE = probeCase;
  const proc = Bun.spawn([process.execPath, "-e", PROBE], { cwd: apiRoot, env, stdout: "pipe", stderr: "pipe" });
  const [stdout, exitCode] = await Promise.all([new Response(proc.stdout).text(), proc.exited]);
  expect(exitCode).toBe(0);
  const line = stdout.split("\n").find((l) => l.startsWith("RESULT ")) ?? "RESULT {}";
  return JSON.parse(line.slice("RESULT ".length)) as {
    status: number;
    body: string;
    audit: Array<{ action: string; userId: string; copropertyId: string }>;
  };
}

describe("active-coproperty switch in production mode (#1043)", () => {
  test("a member's session without X-Coproperty-Id switches with 200 and one coproperty.switch audit row", async () => {
    const out = await runProbe("member");
    expect(out.status).toBe(200);
    expect(out.body).toContain("active_coproperty_id");
    expect(out.body).not.toContain("missingCopropertyHeader");
    expect(out.audit).toHaveLength(1);
    expect(out.audit[0]?.action).toBe("coproperty.switch");
  });

  test("a non-member's session without X-Coproperty-Id is refused with 403 forbidden_coproperty and writes zero audit rows", async () => {
    const out = await runProbe("non_member");
    expect(out.status).toBe(403);
    expect(out.body).toContain("forbidden_coproperty");
    expect(out.body).not.toContain("missingCopropertyHeader");
    expect(out.audit).toHaveLength(0);
  });

  test("without a session the switch answers 401 unauthenticated", async () => {
    const out = await runProbe("nosession");
    expect(out.status).toBe(401);
    expect(out.body).toContain("unauthenticated");
  });
});
