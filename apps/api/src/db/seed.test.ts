// seed.ts refuses to run outside NODE_ENV=development|test. The child gets production-shaped settings
// (the boot checks in env.ts and auth.ts pass), so only the seed guard can stop it. No database is touched.
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";

const apiRoot = resolve(import.meta.dir, "../..");
const seedModule = resolve(import.meta.dir, "seed.ts");

describe("seed guard", () => {
  test("seed refuses to run with NODE_ENV=production", async () => {
    const env: Record<string, string> = {};
    for (const [key, value] of Object.entries(process.env)) {
      if (value !== undefined && key !== "GESTIAPH_E0_DEV_AUTH") env[key] = value;
    }
    Object.assign(env, {
      NODE_ENV: "production",
      DATABASE_URL: "postgres://unused@127.0.0.1:1/unused",
      WEB_ORIGIN: "https://app.test",
      BETTER_AUTH_URL: "https://app.test",
      BETTER_AUTH_SECRET: "seed-test-secret-min-32-characters-long",
      PUBLIC_SITE_URL: "https://site.test",
      PUBLIC_APP_URL: "https://app.test",
      GMAIL_USER: "bot@gmail.test",
      GMAIL_APP_PASSWORD: "app-pass",
      EMAIL_FROM: "GestiaPH <bot@gmail.test>",
      SEED_DEV_PASSWORD: "seed-test-password-123",
    });
    const proc = Bun.spawn([process.execPath, seedModule], {
      cwd: apiRoot,
      env,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stderr, exitCode] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("seed.ts solo corre con NODE_ENV=development o test (actual: production)");
  });
});
