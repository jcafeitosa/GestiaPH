// GET /v1/session/memberships under dev auth, in a child process on the production DB roles: gestiaph_api for the
// business pool and gestiaph_auth for Better Auth. The dev path reads the user's two-factor flag; that read must go
// through gestiaph_auth, because gestiaph_api has no grant on `user`.
// Requires TEST_API_DATABASE_URL and TEST_AUTH_DATABASE_URL (scripts/test-db.sh sets both).
import { afterAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { resolve } from "node:path";
import { db } from "../db/client.ts";
import { user } from "../db/schema.ts";

const apiDatabaseUrl = process.env.TEST_API_DATABASE_URL;
const authDatabaseUrl = process.env.TEST_AUTH_DATABASE_URL;
// Skipped, not thrown, when either URL is missing (plain `bun test` stays clean); scripts/test-db.sh and CI set both.
const enabled = [apiDatabaseUrl, authDatabaseUrl].every(Boolean);

function requireTestUrls(): { apiDatabaseUrl: string; authDatabaseUrl: string } {
  if (!apiDatabaseUrl || !authDatabaseUrl) {
    throw new Error("TEST_API_DATABASE_URL and TEST_AUTH_DATABASE_URL are required; run this suite through scripts/test-db.sh");
  }
  return { apiDatabaseUrl, authDatabaseUrl };
}
const urls = enabled ? requireTestUrls() : { apiDatabaseUrl: apiDatabaseUrl ?? "", authDatabaseUrl: authDatabaseUrl ?? "" };

const apiRoot = resolve(import.meta.dir, "../..");
const routesModule = resolve(apiRoot, "src/tenant/routes.ts");
const pgErrorsModule = resolve(apiRoot, "src/db/pg-errors.ts");
const ORIGIN = "https://api.example.test";
const PATH = `${ORIGIN}/v1/session/memberships`;

type ChildResult = { status: number | null; twoFactorEnabled: boolean | null; sqlState: string | null };

/** Runs the memberships handler once under dev auth in a fresh process; the child prints one JSON line. */
async function runDevMembershipsChild(userId: string): Promise<ChildResult> {
  const script = `
const { handleListMemberships } = await import(${JSON.stringify(routesModule)});
const { sqlStateOf } = await import(${JSON.stringify(pgErrorsModule)});
let out;
try {
  const res = await handleListMemberships(new Request(${JSON.stringify(PATH)}, { headers: { "x-dev-user-id": ${JSON.stringify(userId)} } }));
  const body = await res.json();
  out = { status: res.status, twoFactorEnabled: body.two_factor_enabled ?? null, sqlState: null };
} catch (err) {
  out = { status: null, twoFactorEnabled: null, sqlState: sqlStateOf(err) ?? null };
}
console.log(JSON.stringify(out));
`;
  const proc = Bun.spawn([process.execPath, "--no-env-file", "-e", script], {
    cwd: apiRoot,
    env: {
      PATH: process.env.PATH ?? "",
      HOME: process.env.HOME ?? "",
      APP_ENV: "development",
      NODE_ENV: "development",
      GESTIAPH_E0_DEV_AUTH: "1",
      DATABASE_URL: urls.apiDatabaseUrl,
      AUTH_DATABASE_URL: urls.authDatabaseUrl,
      BETTER_AUTH_URL: ORIGIN,
      API_PUBLIC_URL: ORIGIN,
      BETTER_AUTH_SECRET: "development-secret-min-32-characters-long",
      WEB_ORIGIN: "https://app.example.test",
      PUBLIC_SITE_URL: "https://example.test",
      PUBLIC_APP_URL: "https://app.example.test",
      GMAIL_USER: "ops@example.test",
      GMAIL_APP_PASSWORD: "app-password",
      EMAIL_FROM: "ops@example.test",
    },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) throw new Error(`dev-memberships child exited ${code}: ${stderr.slice(-2000)}`);
  return JSON.parse(stdout.trim().split("\n").at(-1) ?? "") as ChildResult;
}

describe.skipIf(!enabled)("GET /v1/session/memberships under dev auth (gestiaph_api + gestiaph_auth, child process)", () => {
  const userId = crypto.randomUUID();
  const email = `dev-memberships-${userId}@test.local`;

  afterAll(async () => {
    await db.delete(user).where(eq(user.id, userId));
  });

  test("setup: a user with a verified second factor", async () => {
    await db.execute(sql`
      insert into "user" ("id", "name", "email", "email_verified", "two_factor_enabled", "created_at", "updated_at")
      values (${userId}, 'Dev memberships', ${email}, true, true, now(), now())
    `);
  });

  test("dev-auth memberships read returns the two-factor flag without gestiaph_api on user", async () => {
    const result = await runDevMembershipsChild(userId);
    expect(result.sqlState).toBeNull();
    expect(result.status).toBe(200);
    expect(result.twoFactorEnabled).toBe(true);
  });
});
