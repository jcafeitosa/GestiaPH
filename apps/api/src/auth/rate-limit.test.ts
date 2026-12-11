// Better Auth rate limits on the brute-force surfaces (sign-in, sign-up, reset, 2FA), stored in Postgres so that
// every API instance shares the counter. Gated on TEST_DATABASE_URL. Rate limiting is off under NODE_ENV=test by
// default, so this suite turns it on explicitly.
import { afterAll, describe, expect, test } from "bun:test";
import { eq, like } from "drizzle-orm";
import { db } from "../db/client.ts";
import { user } from "../db/schema.ts";
import { rateLimit } from "../db/auth-schema.ts";
import { env } from "../env.ts";
import { AUTH_RATE_LIMIT_RULES, createAuth } from "./auth.ts";
import { createOutboxSender } from "./email-sender.ts";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rm } from "node:fs/promises";
describe("auth client IP header configuration", () => {
  test("uses the configured trusted proxy header, defaulting to the overwritten X-Real-IP header", () => {
    expect(env.AUTH_CLIENT_IP_HEADER).toBe(process.env.AUTH_CLIENT_IP_HEADER?.trim() || "x-real-ip");
  });
});


describe.skipIf(!process.env.TEST_DATABASE_URL)("auth rate limits (Postgres)", () => {
  const outboxFile = join(tmpdir(), `gestiaph-rate-limit-${crypto.randomUUID()}.jsonl`);
  const auth = createAuth({ emailSender: createOutboxSender(outboxFile), rateLimitEnabled: true });
  const origin = new URL(env.BETTER_AUTH_URL).origin;
  const emails: string[] = [];

  afterAll(async () => {
    for (const email of emails) await db.delete(user).where(eq(user.email, email));
    await rm(outboxFile, { force: true });
  });

  /** A fresh client address per test, so counters from one test never throttle another. */
  function clientIp(): string {
    return `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  }

  function signIn(email: string, password: string, ip: string) {
    return auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin, [env.AUTH_CLIENT_IP_HEADER]: ip },
        body: JSON.stringify({ email, password }),
      }),
    );
  }

  test("the sign-in rule is stricter than the global rule", () => {
    expect(AUTH_RATE_LIMIT_RULES["/sign-in/email"].max).toBeLessThan(100);
    expect(AUTH_RATE_LIMIT_RULES["/request-password-reset"].max).toBeLessThanOrEqual(AUTH_RATE_LIMIT_RULES["/sign-in/email"].max);
  });

  test("repeated wrong passwords from one address are throttled with 429", async () => {
    const email = `rl-${crypto.randomUUID()}@test.local`;
    emails.push(email);
    const ip = clientIp();
    await auth.api.signUpEmail({ body: { email, password: "Clave-segura-2026!", name: "RL" } });
    await db.update(user).set({ emailVerified: true }).where(eq(user.email, email));

    const statuses: number[] = [];
    for (let i = 0; i < AUTH_RATE_LIMIT_RULES["/sign-in/email"].max + 2; i++) {
      statuses.push((await signIn(email, "equivocada-000", ip)).status);
    }
    expect(statuses.slice(0, AUTH_RATE_LIMIT_RULES["/sign-in/email"].max).every((s) => s === 401)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });

  test("the counter lives in the rate_limit table, not process memory", async () => {
    const ip = clientIp();
    const email = `rl-${crypto.randomUUID()}@test.local`;
    emails.push(email);
    await signIn(email, "equivocada-000", ip);
    const rows = await db.select({ key: rateLimit.key }).from(rateLimit).where(like(rateLimit.key, "%sign-in%")).limit(1);
    expect(rows.length).toBe(1);
  });
});
