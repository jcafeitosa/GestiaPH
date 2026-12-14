import { beforeEach, describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { createApp } from "../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  resetDevTenantStore,
} from "./dev-store.ts";

// GESTIAPH_E0_DEV_AUTH=1 comes from test/preload.ts.
beforeEach(() => {
  resetDevTenantStore();
});

describe("E0 tenant guard", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp();
  });

  test("rejects cross-tenant access (403 es-CO)", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/tenant/ping", {
        headers: {
          "x-dev-user-id": DEV_USER_ALPHA,
          "x-coproperty-id": DEV_COPROPERTY_B,
        },
      }),
    );
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error?: string; message?: string };
    expect(body.error).toBe("forbidden_coproperty");
    expect(body.message).toContain("No tienes permiso");
  });

  test("allows member coproperty ping", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/tenant/ping", {
        headers: {
          "x-dev-user-id": DEV_USER_ALPHA,
          "x-coproperty-id": DEV_COPROPERTY_A,
        },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { coproperty_id?: string };
    expect(body.coproperty_id).toBe(DEV_COPROPERTY_A);
  });

  test("active-coproperty switches session for beta user only on B", async () => {
    const setA = await app.handle(
      new Request("http://localhost/v1/session/active-coproperty", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-dev-user-id": DEV_USER_BETA,
        },
        body: JSON.stringify({ coproperty_id: DEV_COPROPERTY_A }),
      }),
    );
    expect(setA.status).toBe(403);

    const setB = await app.handle(
      new Request("http://localhost/v1/session/active-coproperty", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-dev-user-id": DEV_USER_BETA,
        },
        body: JSON.stringify({ coproperty_id: DEV_COPROPERTY_B }),
      }),
    );
    expect(setB.status).toBe(200);
  });

  test("active-coproperty rejects a malformed coproperty_id with 400", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/session/active-coproperty", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-dev-user-id": DEV_USER_ALPHA,
        },
        body: JSON.stringify({ coproperty_id: "not-a-uuid" }),
      }),
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code?: string; error?: { code?: string } };
    expect(JSON.stringify(body)).toContain("invalid_coproperty_id");
  });
});

// The flag is read once at module load, so the flag-off guard runs in a child process.
test("without dev auth, the dev header does not authenticate the tenant guard", async () => {
  const appModule = resolve(import.meta.dir, "../app.ts");
  const script = `
const { createApp } = await import(${JSON.stringify(appModule)});
const res = await createApp().handle(new Request("http://localhost/v1/tenant/ping", {
  headers: {
    "x-dev-user-id": ${JSON.stringify(DEV_USER_ALPHA)},
    "x-coproperty-id": ${JSON.stringify(DEV_COPROPERTY_A)},
  },
}));
console.log(JSON.stringify({ status: res.status, body: await res.json() }));
`;
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "GESTIAPH_E0_DEV_AUTH" && key !== "NODE_ENV" && key !== "APP_ENV") env[key] = value;
  }
  // Deterministic test-mode child: NODE_ENV=test suppresses access-log writes to stderr,
  // APP_ENV=development is the only APP_ENV allowed alongside NODE_ENV=test (see env.ts).
  env.NODE_ENV = "test";
  env.APP_ENV = "development";
  // The child runs in the bun test runtime (markBunTestRuntime is implicit via NODE_ENV=test in this harness),
  // which reads TEST_DATABASE_URL; the production runtime reads DATABASE_URL. Set both to the test DB when set.
  env.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgres://gestiaph:x@127.0.0.1:1/gestiaph";
  const proc = Bun.spawn([process.execPath, "-e", script], {
    cwd: resolve(import.meta.dir, "../.."),
    env,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  expect(stderr).toBe("");
  expect(exitCode).toBe(0);
  const result = JSON.parse(stdout) as { status: number; body: { error?: string } };
  expect(result.status).toBe(401);
  expect(result.body.error).toBe("unauthenticated");
});