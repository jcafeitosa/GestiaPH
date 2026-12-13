// Platform guard under dev auth (E0), in a child process on the production DB roles: gestiaph_api for the business
// pool and gestiaph_auth for Better Auth. The dev path must not read `user` as gestiaph_api, which has no grant there.
// Requires TEST_API_DATABASE_URL and TEST_AUTH_DATABASE_URL (scripts/test-db.sh sets both).
import { afterAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { resolve } from "node:path";
import { db } from "../../db/client.ts";
import { user } from "../../db/schema.ts";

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

const apiRoot = resolve(import.meta.dir, "../../..");
const appModule = resolve(apiRoot, "src/app.ts");
const guardModule = resolve(apiRoot, "src/modules/platform/guard.ts");
const pgErrorsModule = resolve(apiRoot, "src/db/pg-errors.ts");
const ORIGIN = "https://api.example.test";
const PATH = "/v1/platform/coproperties?country_code=CO&limit=50";

type ChildResult = {
  http: { status: number };
  guard: { status: number | null; sqlState: string | null };
};

/** Runs one dev-auth request and one direct guard call in a fresh process; the child prints one JSON line. */
async function runDevAuthChild(userId: string): Promise<ChildResult> {
  const script = `
const { createApp } = await import(${JSON.stringify(appModule)});
const { runAsPlatformOperator } = await import(${JSON.stringify(guardModule)});
const { sqlStateOf } = await import(${JSON.stringify(pgErrorsModule)});
const app = createApp();
const headers = { "x-dev-user-id": ${JSON.stringify(userId)}, origin: ${JSON.stringify(ORIGIN)} };
const res = await app.handle(new Request(${JSON.stringify(ORIGIN + PATH)}, { headers }));
let guard = { status: null, sqlState: null };
try {
  const r = await runAsPlatformOperator(
    new Request(${JSON.stringify(ORIGIN + PATH)}, { headers }),
    async () => new Response("granted", { status: 200 }),
  );
  guard = { status: r.status, sqlState: null };
} catch (err) {
  guard = { status: null, sqlState: sqlStateOf(err) ?? null };
}
console.log(JSON.stringify({ http: { status: res.status }, guard }));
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
  if (code !== 0) throw new Error(`dev-auth child exited ${code}: ${stderr.slice(-2000)}`);
  return JSON.parse(stdout.trim().split("\n").at(-1) ?? "") as ChildResult;
}

describe.skipIf(!enabled)("platform guard under dev auth (gestiaph_api + gestiaph_auth, child process)", () => {
  const userId = crypto.randomUUID();
  const email = `dev-guard-${userId}@test.local`;

  afterAll(async () => {
    await db.execute(sql`delete from "platform_role_grant" where "user_id" = ${userId}`);
    await db.delete(user).where(eq(user.id, userId));
  });

  test("setup: operator with a verified second factor and a platform_operator grant", async () => {
    await db.execute(sql`
      insert into "user" ("id", "name", "email", "email_verified", "two_factor_enabled", "created_at", "updated_at")
      values (${userId}, 'Dev guard', ${email}, true, true, now(), now())
    `);
    await db.execute(sql`
      insert into "platform_role_grant" ("user_id", "role") values (${userId}, 'platform_operator')
    `);
  });

  test("dev-auth operator reaches the platform read: the guard reads the user without gestiaph_api on user", async () => {
    const result = await runDevAuthChild(userId);
    expect(result.guard.sqlState).toBeNull();
    expect(result.guard.status).toBe(200);
    expect(result.http.status).toBe(200);
  });
});
