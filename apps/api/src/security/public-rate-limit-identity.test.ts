// M43 public quota under the production DB roles: consumePublicQuota and purgeExpiredQuotas run in a child process
// with gestiaph_api for the business pool and gestiaph_auth for Better Auth. rate_limit is an auth-domain table, so the
// quota must go through gestiaph_auth; gestiaph_api has no grant on it.
// Requires TEST_API_DATABASE_URL and TEST_AUTH_DATABASE_URL (scripts/test-db.sh sets both).
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq, like } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { db } from "../db/client.ts";
import { rateLimit } from "../db/auth-schema.ts";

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
const quotaModule = resolve(apiRoot, "src/security/public-rate-limit.ts");
const pgErrorsModule = resolve(apiRoot, "src/db/pg-errors.ts");
const ORIGIN = "https://api.example.test";
const now = Date.UTC(2026, 11, 10, 12, 0, 0);
const hour = 60 * 60_000;
const PREFIX = `test-quota-child-${randomUUID()}:`;
const KEY = `${PREFIX}window`;
const PURGE_KEY = `${PREFIX}purge`;

type ChildResult = {
  admitted: boolean[] | null;
  quotaSqlState: string | null;
  deleted: number | null;
  purgeSqlState: string | null;
};

/** Runs one quota admission sequence and one purge in a fresh process; the child prints one JSON line. */
async function runQuotaChild(): Promise<ChildResult> {
  const script = `
const { consumePublicQuota, purgeExpiredQuotas, PUBLIC_QUOTA_RETENTION_MS } = await import(${JSON.stringify(quotaModule)});
const { sqlStateOf } = await import(${JSON.stringify(pgErrorsModule)});
const out = { admitted: null, quotaSqlState: null, deleted: null, purgeSqlState: null };
try {
  const limit = { max: 2, windowMs: ${hour} };
  const admitted = [];
  for (let i = 0; i < 3; i++) admitted.push(await consumePublicQuota(${JSON.stringify(KEY)}, limit, { nowMs: ${now} + i, random: () => 0.99 }));
  out.admitted = admitted;
} catch (err) {
  out.quotaSqlState = sqlStateOf(err) ?? null;
}
try {
  out.deleted = await purgeExpiredQuotas(${now} - PUBLIC_QUOTA_RETENTION_MS);
} catch (err) {
  out.purgeSqlState = sqlStateOf(err) ?? null;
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
  if (code !== 0) throw new Error(`public-quota child exited ${code}: ${stderr.slice(-2000)}`);
  return JSON.parse(stdout.trim().split("\n").at(-1) ?? "") as ChildResult;
}

describe.skipIf(!enabled)("public quota under gestiaph_api + gestiaph_auth (child process)", () => {
  let result: ChildResult;

  beforeAll(async () => {
    // Owner seeds an expired row: lastRequest 1 sorts first, so the bounded purge (oldest first) certainly takes it.
    await db.insert(rateLimit).values({ id: randomUUID(), key: PURGE_KEY, count: 1, lastRequest: 1 });
    result = await runQuotaChild();
  });

  afterAll(async () => {
    await db.delete(rateLimit).where(like(rateLimit.key, `${PREFIX}%`));
  });

  test("consumePublicQuota admits up to max inside the window and refuses the next request", async () => {
    expect(result.quotaSqlState).toBeNull();
    expect(result.admitted).toEqual([true, true, false]);
  });

  test("the quota counter row is written: one row for the key, count at max", async () => {
    const rows = await db.select({ count: rateLimit.count }).from(rateLimit).where(eq(rateLimit.key, KEY));
    expect(rows).toEqual([{ count: 2 }]);
  });

  test("purgeExpiredQuotas deletes the expired row", async () => {
    expect(result.purgeSqlState).toBeNull();
    expect(result.deleted).toBeGreaterThanOrEqual(1);
    const rows = await db.select({ id: rateLimit.id }).from(rateLimit).where(eq(rateLimit.key, PURGE_KEY));
    expect(rows).toHaveLength(0);
  });
});
