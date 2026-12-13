// Platform guard over a real MFA session, in a production child process. The test process runs as the owner and
// preloads dev auth, so it cannot reproduce the production path: the child gets gestiaph_api for the business DB and
// gestiaph_auth for Better Auth, and reaches the guard through HTTP only (sign-in, TOTP enrolment, platform read).
// Requires TEST_AUTH_DATABASE_URL and TEST_API_DATABASE_URL: throws (fails the file) when either is missing.
import { afterAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { db } from "../../db/client.ts";
import { user } from "../../db/schema.ts";
import { createAuth } from "../../auth/auth.ts";
import { createOutboxSender } from "../../auth/email-sender.ts";
import { env } from "../../env.ts";

const apiRoot = resolve(import.meta.dir, "../../..");
const appModule = resolve(apiRoot, "src/app.ts");
const guardModule = resolve(apiRoot, "src/modules/platform/guard.ts");
const pgErrorsModule = resolve(apiRoot, "src/db/pg-errors.ts");
const ORIGIN = "https://api.example.test";

/** Same production set as test/prod-child.ts, with the two pools this flow needs. */
function productionEnv(): Record<string, string> {
  return {
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    APP_ENV: "production",
    DATABASE_URL: process.env.TEST_API_DATABASE_URL ?? "",
    AUTH_DATABASE_URL: process.env.TEST_AUTH_DATABASE_URL ?? "",
    BETTER_AUTH_URL: ORIGIN,
    API_PUBLIC_URL: ORIGIN,
    BETTER_AUTH_SECRET: "production-secret-min-32-characters-long",
    WEB_ORIGIN: "https://app.example.test",
    PUBLIC_SITE_URL: "https://example.test",
    PUBLIC_APP_URL: "https://app.example.test",
    GMAIL_USER: "ops@example.test",
    GMAIL_APP_PASSWORD: "app-password",
    EMAIL_FROM: "ops@example.test",
  };
}

type ChildResult = {
  signIn: { status: number };
  enable: { status: number };
  verifyTotp: { status: number; body: string };
  platform: { status: number; body: string };
  guard: { status: number | null; sqlState: string | null };
};

/** Runs the whole MFA sequence in a fresh production process; the child prints one JSON line. */
async function runMfaSession(email: string, password: string): Promise<ChildResult> {
  const script = `
const { createRequire } = await import("node:module");
const { createApp } = await import(${JSON.stringify(appModule)});
const app = createApp();
const origin = ${JSON.stringify(ORIGIN)};
const jar = new Map();
const absorb = (res) => {
  for (const c of res.headers.getSetCookie()) {
    const pair = c.split(";")[0] ?? "";
    const i = pair.indexOf("=");
    const name = pair.slice(0, i);
    const value = pair.slice(i + 1);
    if (value === "") jar.delete(name);
    else jar.set(name, value);
  }
};
const call = async (method, path, body) => {
  const res = await app.handle(new Request(origin + path, {
    method,
    headers: {
      "content-type": "application/json",
      origin,
      ...(jar.size > 0 ? { cookie: [...jar].map(([n, v]) => n + "=" + v).join("; ") } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }));
  absorb(res);
  return res;
};

const signIn = await call("POST", "/api/auth/sign-in/email", { email: ${JSON.stringify(email)}, password: ${JSON.stringify(password)} });
const enable = await call("POST", "/api/auth/two-factor/enable", { password: ${JSON.stringify(password)} });
const enableBody = await enable.json();
const secretString = new URL(enableBody.totpURI).searchParams.get("secret");
const requireFromApi = createRequire(${JSON.stringify(apiRoot + "/package.json")});
const requireFromAuth = createRequire(requireFromApi.resolve("better-auth"));
const { base32 } = await import(requireFromAuth.resolve("@better-auth/utils/base32"));
const { createOTP } = await import(requireFromAuth.resolve("@better-auth/utils/otp"));
const code = await createOTP(base32.decode(secretString), { digits: 6 }).totp();
const verify = await call("POST", "/api/auth/two-factor/verify-totp", { code });
const verifyBody = await verify.text();
const platform = await call("GET", "/v1/platform/coproperties?country_code=CO&limit=50", undefined);
// The guard itself, with the same session: a thrown error is reported by SQLSTATE (the HTTP layer hides it as 500).
const { runAsPlatformOperator } = await import(${JSON.stringify(guardModule)});
const { sqlStateOf } = await import(${JSON.stringify(pgErrorsModule)});
const cookieHeader = [...jar].map(([n, v]) => n + "=" + v).join("; ");
let guard = { status: null, sqlState: null };
try {
  const res = await runAsPlatformOperator(
    new Request(origin + "/v1/platform/coproperties?country_code=CO&limit=50", { headers: { cookie: cookieHeader, origin } }),
    async () => new Response("granted", { status: 200 }),
  );
  guard = { status: res.status, sqlState: null };
} catch (err) {
  guard = { status: null, sqlState: sqlStateOf(err) ?? null };
}
console.log(JSON.stringify({
  signIn: { status: signIn.status },
  enable: { status: enable.status },
  verifyTotp: { status: verify.status, body: verifyBody },
  platform: { status: platform.status, body: await platform.text() },
  guard,
}));
`;
  const proc = Bun.spawn([process.execPath, "--no-env-file", "-e", script], {
    cwd: apiRoot,
    env: productionEnv(),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) throw new Error(`production child exited ${code}: ${stderr.slice(-2000)}`);
  return JSON.parse(stdout.trim().split("\n").at(-1) ?? "") as ChildResult;
}

if (!process.env.TEST_AUTH_DATABASE_URL || !process.env.TEST_API_DATABASE_URL) {
  throw new Error("TEST_API_DATABASE_URL and TEST_AUTH_DATABASE_URL are required; run this suite through scripts/test-db.sh");
}

describe("platform guard with a real MFA session (production child, gestiaph_api + gestiaph_auth)", () => {
  {
    const outboxFile = join(tmpdir(), `gestiaph-mfa-guard-${crypto.randomUUID()}.jsonl`);
    const auth = createAuth({ emailSender: createOutboxSender(outboxFile) });
    const email = `mfa-${crypto.randomUUID()}@test.local`;
    const password = "Clave-segura-2026!";
    let result: ChildResult;

    afterAll(async () => {
      await db.delete(user).where(eq(user.email, email));
      await rm(outboxFile, { force: true });
    });

    test("setup: account created, verified, granted platform_operator", async () => {
      const signUp = await auth.handler(
        new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-up/email`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: env.BETTER_AUTH_URL },
          body: JSON.stringify({ email, password, name: "MFA guard" }),
        }),
      );
      expect(signUp.status).toBe(200);
      await db.execute(sql`update "user" set "email_verified" = true where "email" = ${email}`);
      await db.execute(sql`
        insert into "platform_role_grant" ("user_id", "role")
        select "id", 'platform_operator' from "user" where "email" = ${email}
      `);
    });

    test("platform read after TOTP enrolment answers 200 for a platform_operator", async () => {
      result = await runMfaSession(email, password);
      expect(result.signIn.status).toBe(200);
      expect(result.enable.status).toBe(200);
      expect(result.verifyTotp.status).toBe(200);
      expect(result.guard.sqlState).toBeNull();
      expect(result.guard.status).toBe(200);
      expect(result.platform.status).toBe(200);
    });
  }
});
