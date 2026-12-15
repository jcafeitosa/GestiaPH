// client.ts and migrate.ts build their pools at import, so each case runs in a child process with its own environment.
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";

const apiRoot = resolve(import.meta.dir, "../..");
const clientModule = resolve(import.meta.dir, "client.ts");
const runtimeModule = resolve(import.meta.dir, "runtime.ts");
const migrateEntry = resolve(import.meta.dir, "migrate.ts");

// Clean environment (env -i style) plus the given variables: nothing from the developer shell leaks in.
// --no-env-file keeps Bun from loading apps/api/.env into the child.
async function runChild(
  args: string[],
  vars: Record<string, string>,
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const proc = Bun.spawn([process.execPath, "--no-env-file", ...args], {
    cwd: apiRoot,
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...vars },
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

describe("db client under the bun test runtime without TEST_DATABASE_URL", () => {
  const marked = `const { markBunTestRuntime } = await import(${JSON.stringify(runtimeModule)}); markBunTestRuntime();`;

  test("importing the client does not throw", async () => {
    const { stdout, stderr, exitCode } = await runChild(
      ["-e", `${marked} await import(${JSON.stringify(clientModule)}); console.log("LOADED");`],
      { NODE_ENV: "test", DATABASE_URL: "postgres://gestiaph:x@127.0.0.1:1/target_db" },
    );
    expect(stderr).toBe("");
    expect(exitCode).toBe(0);
    expect(stdout.trim()).toBe("LOADED");
  });

  test("the first query fails with the missing-URL message and never uses DATABASE_URL", async () => {
    const script = `
${marked}
const { db } = await import(${JSON.stringify(clientModule)});
const { sql } = await import("drizzle-orm");
try {
  await db.execute(sql.raw("select 1"));
  console.log("NO_ERROR");
} catch (error) {
  // drizzle wraps driver errors as "Failed query: ..." and keeps the original on \`cause\`.
  const root = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  console.log("ERROR:" + (root instanceof Error ? root.message : String(root)));
}
`;
    const { stdout, exitCode } = await runChild(["-e", script], {
      NODE_ENV: "test",
      DATABASE_URL: "postgres://gestiaph:x@127.0.0.1:1/target_db",
    });
    expect(exitCode).toBe(0);
    expect(stdout.trim()).toBe("ERROR:bun test requires TEST_DATABASE_URL");
  });

  // #288: a pool without a connect timeout, a connection lifetime and a statement timeout can pin every slot
  // forever on one stuck query or half-open socket. statement_timeout is a connection parameter, so it is not
  // visible in the resolved options; request-tx.test.ts checks it on a real connection.
  test("every pool carries connectionTimeout and maxLifetime", async () => {
    const script = `
${marked}
process.env.TEST_DATABASE_URL = "postgres://gestiaph:x@127.0.0.1:1/test_db";
process.env.TEST_RELAY_DATABASE_URL = "postgres://gestiaph_relay:x@127.0.0.1:1/relay_db";
process.env.TEST_AUTH_DATABASE_URL = "postgres://gestiaph_auth:x@127.0.0.1:1/auth_db";
const { db, relayDb, authDb } = await import(${JSON.stringify(clientModule)});
for (const [name, pool] of [["db", db.$client], ["relayDb", relayDb.$client], ["authDb", authDb.$client]]) {
  const o = pool.options;
  console.log(name + ":" + JSON.stringify({ connectionTimeout: o.connectionTimeout, maxLifetime: o.maxLifetime }));
  await pool.close();
}
`;
    const { stdout, stderr, exitCode } = await runChild(["-e", script], {
      NODE_ENV: "test",
      DATABASE_URL: "postgres://gestiaph:x@127.0.0.1:1/target_db",
    });
    expect(stderr).toBe("");
    expect(exitCode).toBe(0);
    // The driver normalizes seconds to milliseconds.
    const expected = JSON.stringify({ connectionTimeout: 10_000, maxLifetime: 30 * 60_000 });
    expect(stdout.trim().split("\n")).toEqual([`db:${expected}`, `relayDb:${expected}`, `authDb:${expected}`]);
  });
});

describe("migrate target with NODE_ENV=test", () => {
  test("connects to MIGRATE_DATABASE_URL and never to TEST_DATABASE_URL or DATABASE_URL", async () => {
    const targetHit = Promise.withResolvers<void>();
    let testHits = 0;
    // Listeners only record connections; nothing answers the Postgres handshake, so the child is killed after it dials.
    const target = Bun.listen({
      hostname: "127.0.0.1",
      port: 0,
      socket: { open: () => targetHit.resolve(), data: (socket) => { socket.end(); }, close: () => {}, error: () => {} },
    });
    const testDb = Bun.listen({
      hostname: "127.0.0.1",
      port: 0,
      socket: {
        open: () => {
          testHits++;
        },
        data: (socket) => {
          socket.end();
        },
        close: () => {},
        error: () => {},
      },
    });
    const proc = Bun.spawn([process.execPath, "--no-env-file", migrateEntry], {
      cwd: apiRoot,
      env: {
        PATH: process.env.PATH ?? "",
        HOME: process.env.HOME ?? "",
        NODE_ENV: "test",
        MIGRATE_DATABASE_URL: `postgres://gestiaph:x@127.0.0.1:${target.port}/target_db`,
        // The runtime login must never be used for migrations: it points at a dead port, so any use shows up as a failure.
        DATABASE_URL: "postgres://gestiaph_api:x@127.0.0.1:1/api_login_db",
        TEST_DATABASE_URL: `postgres://gestiaph:x@127.0.0.1:${testDb.port}/test_db`,
      },
      stdout: "pipe",
      stderr: "pipe",
    });
    let dialed = false;
    try {
      // Resolves when the child dials the target, or when it exits without dialing (then the test fails below).
      dialed = await Promise.race([targetHit.promise.then(() => true), proc.exited.then(() => false)]);
    } finally {
      proc.kill();
      await proc.exited;
      target.stop(true);
      testDb.stop(true);
    }
    expect(dialed).toBe(true);
     expect(testHits).toBe(0);
  });
});
