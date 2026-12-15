// T-5: the dev header must not authenticate unless GESTIAPH_E0_DEV_AUTH=1. The flag is read once at
// module load, so each flag value runs in its own process.
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";

const apiRoot = resolve(import.meta.dir, "../..");
const appModule = resolve(import.meta.dir, "../app.ts");
const envModule = resolve(import.meta.dir, "../env.ts");
const devStoreModule = resolve(import.meta.dir, "./dev-store.ts");
const runtimeModule = resolve(import.meta.dir, "../db/runtime.ts");

async function runChild(script: string, overrides: Record<string, string | undefined>) {
  // Deterministic child env: no inherited NODE_ENV/APP_ENV. NODE_ENV=test with APP_ENV unset makes
  // env.NODE_ENV derive "test" (see env.ts), so the child boots in test mode and never writes
  // access-log lines to stderr. TEST_DATABASE_URL is inherited or missing
  // (real error instead of silent wrong-DATABASE target).
  const env: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "NODE_ENV" && key !== "APP_ENV") env[key] = value;
  }
  env.NODE_ENV = "test";
  Object.assign(env, overrides);
  const proc = Bun.spawn([process.execPath, "-e", script], {
    cwd: apiRoot,
    env,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, exitCode };
}

const PROBE = `
const { markBunTestRuntime } = await import(${JSON.stringify(runtimeModule)});
markBunTestRuntime();
const { createApp } = await import(${JSON.stringify(appModule)});
const { DEV_COPROPERTY_A, DEV_USER_ALPHA } = await import(${JSON.stringify(devStoreModule)});
const app = createApp();
const probes = {
  ping: new Request("http://localhost/v1/tenant/ping", {
    headers: { "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": DEV_COPROPERTY_A },
  }),
  devStatus: new Request("http://localhost/v1/dev/auth-status"),
};
const out = {};
for (const [name, req] of Object.entries(probes)) {
  const res = await app.handle(req);
  out[name] = { status: res.status, body: await res.text() };
}
console.log(JSON.stringify(out));
`;

async function probe(flag: string | undefined) {
  const { stdout, stderr, exitCode } = await runChild(PROBE, { GESTIAPH_E0_DEV_AUTH: flag });
  expect(stderr).toBe("");
  expect(exitCode).toBe(0);
  return JSON.parse(stdout) as Record<string, { status: number; body: string }>;
}

describe("T-5 dev auth header", () => {
  test.each([undefined, "0", "true"])(
    "GESTIAPH_E0_DEV_AUTH=%p does not authenticate x-dev-user-id",
    async (value) => {
      const { ping } = await probe(value);
      expect(ping!.status).toBe(401);
    },
  );

  test("GESTIAPH_E0_DEV_AUTH=1 authenticates the same request", async () => {
    const { ping } = await probe("1");
    expect(ping!.status).toBe(200);
  });

  test("the 401 body does not reveal the dev flag", async () => {
    const { ping } = await probe(undefined);
    expect(ping!.body).toContain("unauthenticated");
    expect(ping!.body).not.toContain("GESTIAPH");
  });

  test("the dev auth status route is absent when dev auth is off", async () => {
    const { devStatus } = await probe(undefined);
    expect(devStatus!.status).toBe(404);
  });

  test("the dev auth status route is served when dev auth is on", async () => {
    const { devStatus } = await probe("1");
    expect(devStatus!.status).toBe(200);
    expect(JSON.parse(devStatus!.body)).toMatchObject({ dev_auth: true });
  });

  test.each(["production", "staging", undefined])(
    "GESTIAPH_E0_DEV_AUTH=1 with NODE_ENV=%p fails at boot",
    async (nodeEnv) => {
      const { exitCode, stderr } = await runChild(`await import(${JSON.stringify(envModule)})`, {
        GESTIAPH_E0_DEV_AUTH: "1",
        NODE_ENV: nodeEnv,
      });
      expect(exitCode).not.toBe(0);
      expect(stderr).toContain("GESTIAPH_E0_DEV_AUTH=1 requires NODE_ENV=development or test");
    },
  );
});
