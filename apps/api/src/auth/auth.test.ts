// E-mail verification before login (RN-7 / D-3). The flow runs against Postgres and is gated on
// TEST_DATABASE_URL, like the other DB suites. The boot check spawns a process and needs no database.
import { afterAll, describe, expect, test } from "bun:test";
import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { eq } from "drizzle-orm";
import { db } from "../db/client.ts";
import { user } from "../db/schema.ts";
import { createAuth } from "./auth.ts";
import { createOutboxSender, type VerificationEmail } from "./email-sender.ts";

const apiRoot = resolve(import.meta.dir, "../..");

// The boot checks read these. A developer shell may export them, so each child starts without them.
const BOOT_KEYS = ["APP_ENV", "GESTIAPH_E0_DEV_AUTH", "GMAIL_USER", "GMAIL_APP_PASSWORD", "EMAIL_FROM"];

function bootEnv(overrides: Record<string, string>): Record<string, string> {
  // Server variables production boot requires; a value inherited from the shell wins.
  const env: Record<string, string> = {
    BETTER_AUTH_SECRET: "boot-test-secret-min-32-characters-long",
    BETTER_AUTH_URL: "https://api.example.test",
    WEB_ORIGIN: "https://app.example.test",
    PUBLIC_SITE_URL: "https://example.test",
    PUBLIC_APP_URL: "https://app.example.test",
  };
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && !BOOT_KEYS.includes(key)) env[key] = value;
  }
  // Production boot builds the SQL client at load; the child never queries, so the URL needs no server.
  return { ...env, DATABASE_URL: "postgres://unused@127.0.0.1:1/unused", ...overrides };
}

test("NODE_ENV=production without Gmail credentials fails at boot", async () => {
  const authModule = join(import.meta.dir, "auth.ts");
  const proc = Bun.spawn([process.execPath, "-e", `await import(${JSON.stringify(authModule)})`], {
    cwd: apiRoot,
    env: bootEnv({ NODE_ENV: "production" }),
    stdout: "ignore",
    stderr: "pipe",
  });
  const [stderr, exitCode] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
  expect(exitCode).not.toBe(0);
  expect(stderr).toContain("EmailProviderNotConfiguredError");
});

test("NODE_ENV=production boots with the Gmail sender configured", async () => {
  const authModule = join(import.meta.dir, "auth.ts");
  const proc = Bun.spawn([process.execPath, "-e", `await import(${JSON.stringify(authModule)})`], {
    cwd: apiRoot,
    env: bootEnv({
      NODE_ENV: "production",
      GMAIL_USER: "bot@gmail.test",
      GMAIL_APP_PASSWORD: "app-pass",
      EMAIL_FROM: "GestiaPH <bot@gmail.test>",
    }),
    stdout: "ignore",
    stderr: "pipe",
  });
  const [stderr, exitCode] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
  expect(stderr).not.toContain("EmailProviderNotConfiguredError");
  expect(exitCode).toBe(0);
});

describe.skipIf(!process.env.TEST_DATABASE_URL)("e-mail verification gates login (Postgres)", () => {
  const outboxFile = join(tmpdir(), `gestiaph-auth-test-${crypto.randomUUID()}.jsonl`);
  const auth = createAuth({ emailSender: createOutboxSender(outboxFile) });
  const email = `verify-${crypto.randomUUID()}@test.local`;
  const password = "clave-de-prueba-123";

  async function sentTo(address: string): Promise<VerificationEmail[]> {
    const raw = await readFile(outboxFile, "utf8").catch(() => "");
    return raw
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as VerificationEmail)
      .filter((message) => message.to === address);
  }

  afterAll(async () => {
    await db.delete(user).where(eq(user.email, email));
    await rm(outboxFile, { force: true });
  });

  test("unverified account is rejected; after verifying the link, sign-in succeeds", async () => {
    await auth.api.signUpEmail({ body: { email, password, name: "Verificación" } });

    const rejected = await auth.api.signInEmail({ body: { email, password } }).then(
      () => null,
      (error: unknown) => error,
    );
    expect((rejected as { body?: { code?: string } } | null)?.body?.code).toBe("EMAIL_NOT_VERIFIED");

    const [message] = await sentTo(email);
    expect(message?.verificationUrl).toContain("/api/auth/verify-email?token=");

    await auth.handler(new Request(message!.verificationUrl));
    const [row] = await db.select({ emailVerified: user.emailVerified }).from(user).where(eq(user.email, email));
    expect(row?.emailVerified).toBe(true);

    const session = await auth.api.signInEmail({ body: { email, password } });
    expect(session.user.email).toBe(email);
  });
});
