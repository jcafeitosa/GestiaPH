// B-30: in production the global error contract must not echo the submitted value, the schema, or a stack.
// Runs in a child process with NODE_ENV=production, because Elysia reads it when the app is built.
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { PRODUCTION_VARS } from "../test/prod-child.ts";

const apiRoot = resolve(import.meta.dir, "..");
const appModule = resolve(apiRoot, "src/app.ts");

const SUBMITTED = "SUBMITTED_VALUE_5531";
const BOOM = "SECRET_STACK_MARKER_7319";

const SCRIPT = `
const { createApp } = await import(${JSON.stringify(appModule)});
const { t } = await import("elysia");
const app = createApp()
  .post("/__validate", ({ body }) => body, { body: t.Object({ amount: t.Number() }) })
  .get("/__boom", () => { throw new Error(${JSON.stringify(BOOM)}); });
const v = await app.handle(new Request("http://localhost/__validate", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ amount: ${JSON.stringify(SUBMITTED)} }),
}));
const b = await app.handle(new Request("http://localhost/__boom"));
console.log(JSON.stringify({
  node_env: process.env.NODE_ENV,
  validation: { status: v.status, body: await v.text() },
  boom: { status: b.status, body: await b.text() },
}));
`;

describe("production error contract (B-30)", () => {
  test("NODE_ENV=production in the child; validation and 500 bodies leak no value, schema or stack", async () => {
    const proc = Bun.spawn([process.execPath, "--no-env-file", "-e", SCRIPT], {
      cwd: apiRoot,
      env: {
        PATH: process.env.PATH ?? "",
        HOME: process.env.HOME ?? "",
        ...PRODUCTION_VARS,
        NODE_ENV: "production",
      },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    expect(exitCode, stderr).toBe(0);
    const out = JSON.parse(stdout.trim()) as {
      node_env: string;
      validation: { status: number; body: string };
      boom: { status: number; body: string };
    };

    expect(out.node_env).toBe("production");

    expect([400, 422]).toContain(out.validation.status);
    expect(out.validation.body).not.toContain(SUBMITTED);
    expect(out.validation.body).not.toContain('"expected"');

    expect(out.boom.status).toBe(500);
    expect(out.boom.body).not.toContain(BOOM);
    expect(out.boom.body).not.toMatch(/\bat [\w.<>]+ \(/);
    expect(JSON.parse(out.boom.body).error).toBe("internal");
  });
});
