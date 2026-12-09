// client.ts builds the pool at import, so each case runs in a child process with its own environment.
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";

const apiRoot = resolve(import.meta.dir, "../..");
const clientModule = resolve(import.meta.dir, "client.ts");

async function runChild(script: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== "TEST_DATABASE_URL" && key !== "DATABASE_URL") env[key] = value;
  }
  const proc = Bun.spawn([process.execPath, "-e", script], {
    cwd: apiRoot,
    env: { ...env, NODE_ENV: "test" },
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

describe("db client under NODE_ENV=test without TEST_DATABASE_URL", () => {
  test("importing the client does not throw", async () => {
    const { stdout, stderr, exitCode } = await runChild(
      `await import(${JSON.stringify(clientModule)}); console.log("LOADED");`,
    );
    expect(stderr).toBe("");
    expect(exitCode).toBe(0);
    expect(stdout.trim()).toBe("LOADED");
  });

  test("the first query fails with the missing-URL message", async () => {
    const script = `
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
    const { stdout, exitCode } = await runChild(script);
    expect(exitCode).toBe(0);
    expect(stdout.trim()).toBe("ERROR:NODE_ENV=test requires TEST_DATABASE_URL");
  });
});
