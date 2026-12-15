// E-mail verification before login (RN-7 / D-3). The flow runs against Postgres and is gated on
// TEST_DATABASE_URL, like the other DB suites. The boot check spawns a process and needs no database.
import { afterAll, describe, expect, test } from "bun:test";
import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { eq, inArray } from "drizzle-orm";
import { authDb, db } from "../db/client.ts";
import { user } from "../db/schema.ts";
import { env } from "../env.ts";
import { expectStaysEmptyFor, waitForCondition } from "../../test/wait-for.ts";
import { createAuth } from "./auth.ts";
import { createOutboxSender, type OutgoingEmail } from "./email-sender.ts";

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

test("password policy (RF-172, #444): an 8-character password is refused before any database write", async () => {
  const outboxFile = join(tmpdir(), `gestiaph-auth-pw-${crypto.randomUUID()}.jsonl`);
  const auth = createAuth({ emailSender: createOutboxSender(outboxFile) });
  const origin = new URL(env.BETTER_AUTH_URL).origin;
  try {
    const res = await auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin },
        body: JSON.stringify({
          email: `pw-policy-${crypto.randomUUID()}@test.local`,
          password: "Clave123",
          name: "Política",
        }),
      }),
    );
    expect(res.status).toBe(400);
    expect(((await res.json()) as { code?: string }).code).toBe("PASSWORD_TOO_SHORT");
  } finally {
    await rm(outboxFile, { force: true });
  }
});

type SentEmail = OutgoingEmail & { verificationUrl?: string; resetUrl?: string };

describe.skipIf(!process.env.TEST_DATABASE_URL)("e-mail verification and password reset (Postgres)", () => {
  const outboxFile = join(tmpdir(), `gestiaph-auth-test-${crypto.randomUUID()}.jsonl`);
  const auth = createAuth({ emailSender: createOutboxSender(outboxFile) });
  const email = `verify-${crypto.randomUUID()}@test.local`;
  const resetEmail = `reset-${crypto.randomUUID()}@test.local`;
  const unknownEmail = `nobody-${crypto.randomUUID()}@test.local`;
  const password = "clave-de-prueba-123";
  let knownResetResponse: Awaited<ReturnType<typeof auth.api.requestPasswordReset>>;

  async function sentTo(address: string): Promise<SentEmail[]> {
    const raw = await readFile(outboxFile, "utf8").catch(() => "");
    return raw
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as SentEmail)
      .filter((message) => message.to === address);
  }

  // Integration test: background sends (sign-up verification, reset) have no completion handle, so the
  // outbox is awaited by condition (RF-099, #371) — it returns the moment the mail lands, and times
  // out naming the expected mail instead of returning [] for a downstream assertion to trip on.
  async function waitForMail(address: string, pick: (message: SentEmail) => boolean): Promise<SentEmail> {
    return waitForCondition(
      async () => (await sentTo(address)).filter(pick)[0] ?? null,
      { label: `outbox mail for ${address}` },
    );
  }

  afterAll(async () => {
    await db.delete(user).where(inArray(user.email, [email, resetEmail]));
    await rm(outboxFile, { force: true });
  });

  test("unverified account is rejected; after verifying the link, sign-in succeeds", async () => {
    await auth.api.signUpEmail({ body: { email, password, name: "Verificación" } });

    const rejected = await auth.api.signInEmail({ body: { email, password } }).then(
      () => null,
      (error: unknown) => error,
    );
    expect((rejected as { body?: { code?: string } } | null)?.body?.code).toBe("EMAIL_NOT_VERIFIED");

    const message = await waitForMail(email, (m) => m.verificationUrl !== undefined);
    const verificationUrl = message.verificationUrl ?? "";
    expect(verificationUrl).toContain("/api/auth/verify-email?token=");

    await auth.handler(new Request(verificationUrl));
    const [row] = await authDb.select({ emailVerified: user.emailVerified }).from(user).where(eq(user.email, email));
    expect(row?.emailVerified).toBe(true);

    const session = await auth.api.signInEmail({ body: { email, password } });
    expect(session.user.email).toBe(email);
  });

  test("password reset mails a restablecer link to an existing account", async () => {
    await auth.api.signUpEmail({ body: { email: resetEmail, password, name: "Recuperación" } });
    await authDb.update(user).set({ emailVerified: true }).where(eq(user.email, resetEmail));

    knownResetResponse = await auth.api.requestPasswordReset({
      body: { email: resetEmail, redirectTo: `${env.WEB_ORIGIN}/restablecer` },
    });

    // Better Auth mails its own reset URL; it redirects to the web page with ?token= (see recovery-mfa.test.ts).
    const message = await waitForMail(resetEmail, (m) => m.resetUrl !== undefined);
    expect(message.resetUrl).toStartWith(`${env.BETTER_AUTH_URL}/api/auth/reset-password/`);
  });

  test("password reset answers the same for an unknown address and sends nothing", async () => {
    const response = await auth.api.requestPasswordReset({ body: { email: unknownEmail } });
    expect(response).toEqual(knownResetResponse);
    // Negative check: sends are background with no awaitable signal, so absence is asserted over a
    // bounded observation window (RF-099): any stray send fails the moment it lands.
    await expectStaysEmptyFor(() => sentTo(unknownEmail), { label: `mail for unknown ${unknownEmail}` });
  });

  test("a valid reset token sets the new password; the old password stops working", async () => {
    const newPassword = "clave-nueva-456-xyz";
    const message = await waitForMail(resetEmail, (m) => m.resetUrl !== undefined);
    const token = new URL(message.resetUrl ?? "").pathname.split("/").at(-1) ?? "";
    expect(token).not.toBe("");

    await auth.api.resetPassword({ body: { newPassword, token } });

    const oldPassword = await auth.api.signInEmail({ body: { email: resetEmail, password } }).then(
      () => "accepted",
      () => "rejected",
    );
    expect(oldPassword).toBe("rejected");

    const session = await auth.api.signInEmail({ body: { email: resetEmail, password: newPassword } });
    expect(session.user.email).toBe(resetEmail);
  });
});
