// Password recovery and MFA (M2 D-2) through the Better Auth HTTP handler, against Postgres. Gated on
// TEST_DATABASE_URL like the other DB suites. Mail goes to an outbox file: nothing leaves the machine.
import { afterAll, describe, expect, test } from "bun:test";
import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { authDb, db } from "../db/client.ts";
import { user } from "../db/schema.ts";
import { twoFactor, verification } from "../db/auth-schema.ts";
import { env } from "../env.ts";
import { freshTotpCode, totpAt } from "../../test/totp.ts";
import { expectStaysEmptyFor, waitForCondition } from "../../test/wait-for.ts";
import { createAuth, TWO_FACTOR_ISSUER } from "./auth.ts";
import { createOutboxSender, type PasswordResetEmail } from "./email-sender.ts";

describe.skipIf(!process.env.TEST_DATABASE_URL)("password recovery and MFA (Postgres)", () => {
  const outboxFile = join(tmpdir(), `gestiaph-recovery-mfa-${crypto.randomUUID()}.jsonl`);
  const auth = createAuth({ emailSender: createOutboxSender(outboxFile) });
  const origin = new URL(env.BETTER_AUTH_URL).origin;
  const emails: string[] = [];

  afterAll(async () => {
    for (const email of emails) await db.delete(user).where(eq(user.email, email));
    await rm(outboxFile, { force: true });
  });

  /** Calls the auth handler; `cookie` is sent as-is, and the response's Set-Cookie pairs come back joined. */
  async function call(path: string, body?: unknown, cookie?: string) {
    const headers = new Headers({ origin });
    if (cookie) headers.set("cookie", cookie);
    if (body !== undefined) headers.set("content-type", "application/json");
    const res = await auth.handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
    const setCookie = res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0] ?? "")
      .filter((pair) => !pair.endsWith("="))
      .join("; ");
    const text = await res.text();
    return { status: res.status, text, json: (text ? JSON.parse(text) : null) as Record<string, unknown>, setCookie };
  }

  async function verifiedUser(password: string): Promise<string> {
    const email = `auth-${crypto.randomUUID()}@test.local`;
    emails.push(email);
    await auth.api.signUpEmail({ body: { email, password, name: "Prueba" } });
    await authDb.update(user).set({ emailVerified: true }).where(eq(user.email, email));
    return email;
  }

  /** Rows in two_factor for the user: the plugin's secret store, separate from the user flag. */
  async function twoFactorRowCount(email: string): Promise<number> {
    const rows = await authDb
      .select({ id: twoFactor.id })
      .from(twoFactor)
      .innerJoin(user, eq(user.id, twoFactor.userId))
      .where(eq(user.email, email));
    return rows.length;
  }

  async function twoFactorEnabled(email: string): Promise<boolean | null> {
    const [row] = await authDb.select({ on: user.twoFactorEnabled }).from(user).where(eq(user.email, email));
    return row?.on ?? null;
  }

  // sendResetPassword is fire-and-forget (Better Auth docs), so the outbox line lands shortly after the
  // response. Awaited by condition with a 5 s deadline (RF-099, #371): the old 50 x 20 ms budget
  // expired under load/parallel runs even though the mail arrived fine a moment later.
  async function resetMailFor(email: string): Promise<PasswordResetEmail> {
    return waitForCondition(
      async () => {
        const raw = await readFile(outboxFile, "utf8").catch(() => "");
        return (
          raw
            .split("\n")
            .filter(Boolean)
            .map((line) => JSON.parse(line) as PasswordResetEmail)
            .find((m) => m.to === email && typeof m.resetUrl === "string") ?? null
        );
      },
      { label: `password reset e-mail for ${email}` },
    );
  }

  test("password reset: request sends a link, a valid token changes the password, reuse is rejected", async () => {
    const oldPassword = "clave-anterior-123";
    const newPassword = "clave-nueva-456789";
    const email = await verifiedUser(oldPassword);

    const requested = await call("/request-password-reset", { email, redirectTo: `${env.WEB_ORIGIN}/restablecer` });
    expect(requested.status).toBe(200);

    const mail = await resetMailFor(email);
    expect(mail.resetUrl).toStartWith(`${env.BETTER_AUTH_URL}/api/auth/reset-password/`);
    expect(mail.text).toContain(mail.resetUrl);
    const token = new URL(mail.resetUrl).pathname.split("/").pop() ?? "";
    expect(token.length).toBeGreaterThan(10);

    // The link redirects to the web page with the token in the query string.
    const link = await auth.handler(new Request(mail.resetUrl));
    expect(link.status).toBe(302);
    expect(link.headers.get("location")).toBe(`${env.WEB_ORIGIN}/restablecer?token=${token}`);

    const reset = await call("/reset-password", { newPassword, token });
    expect(reset.status).toBe(200);

    expect((await call("/sign-in/email", { email, password: oldPassword })).status).toBe(401);
    expect((await call("/sign-in/email", { email, password: newPassword })).status).toBe(200);

    const reused = await call("/reset-password", { newPassword: "otra-clave-000000", token });
    expect(reused.status).toBe(400);
    expect(reused.json.code).toBe("INVALID_TOKEN");
    expect(reused.text).not.toContain(token);
  });

  test("password reset consumes its verification row: one row before the reset, none after", async () => {
    const oldPassword = "clave-anterior-789";
    const newPassword = "clave-nueva-987654";
    const email = await verifiedUser(oldPassword);

    expect((await call("/request-password-reset", { email, redirectTo: `${env.WEB_ORIGIN}/restablecer` })).status).toBe(200);
    const mail = await resetMailFor(email);
    const token = new URL(mail.resetUrl).pathname.split("/").pop() ?? "";

    // Better Auth stores the reset token as a verification row keyed by `reset-password:<token>`.
    const identifier = `reset-password:${token}`;
    const rowsFor = async () =>
      (await db.select({ id: verification.id }).from(verification).where(eq(verification.identifier, identifier))).length;
    expect(await rowsFor()).toBe(1);

    expect((await call("/reset-password", { newPassword, token })).status).toBe(200);
    expect(await rowsFor()).toBe(0);
  });

  test("password reset for an unknown e-mail answers like a known one and sends nothing", async () => {
    const email = `nadie-${crypto.randomUUID()}@test.local`;
    const res = await call("/request-password-reset", { email, redirectTo: `${env.WEB_ORIGIN}/restablecer` });
    expect(res.status).toBe(200);
    // Negative check: sends are fire-and-forget with no awaitable signal, so absence is asserted over
    // a bounded observation window (RF-099): a stray send fails the moment it lands in the outbox.
    await expectStaysEmptyFor(
      async () => {
        const raw = await readFile(outboxFile, "utf8").catch(() => "");
        return raw.includes(email) ? [email] : [];
      },
      { label: `reset mail for unknown ${email}` },
    );
  });

  test("MFA: enabling needs a valid TOTP, sign-in then asks for the second factor, a backup code works once", async () => {
    const password = "clave-mfa-123456";
    const email = await verifiedUser(password);
    const login = await call("/sign-in/email", { email, password });
    expect(login.status).toBe(200);
    const session = login.setCookie;

    const enabled = await call("/two-factor/enable", { password }, session);
    expect(enabled.status).toBe(200);
    const totpURI = enabled.json.totpURI as string;
    const backupCodes = enabled.json.backupCodes as string[];
    const uri = new URL(totpURI);
    expect(uri.protocol).toBe("otpauth:");
    expect(uri.searchParams.get("issuer")).toBe(TWO_FACTOR_ISSUER);
    expect(backupCodes.length).toBeGreaterThan(0);
    const secret = uri.searchParams.get("secret") ?? "";
    expect(secret).not.toBe("");
    expect(await twoFactorEnabled(email)).toBe(false);

    // Wrong code: still disabled, and the error does not echo the secret. The +10 min offset is 20
    // TOTP windows away, so the wrongness cannot depend on where in a window the test happens to run.
    const wrong = await call("/two-factor/verify-totp", { code: totpAt(secret, Date.now() + 10 * 60_000) }, session);
    expect(wrong.status).toBe(401);
    expect(wrong.text).not.toContain(secret);
    expect(await twoFactorEnabled(email)).toBe(false);

    // Correct codes come from a window with margin left (RF-099): a code minted at Date.now() in the
    // last moments of a 30 s window could expire before the server checks it — the boundary flake.
    const confirmed = await call("/two-factor/verify-totp", { code: await freshTotpCode(secret) }, session);
    expect(confirmed.status).toBe(200);
    expect(await twoFactorEnabled(email)).toBe(true);
    expect(await twoFactorRowCount(email)).toBe(1);

    // Second factor via TOTP.
    const pending = await call("/sign-in/email", { email, password });
    expect(pending.status).toBe(200);
    expect(pending.json.twoFactorRedirect).toBe(true);
    expect(pending.json.token).toBeUndefined();
    expect(pending.setCookie).toContain("two_factor=");
    const viaTotp = await call("/two-factor/verify-totp", { code: await freshTotpCode(secret) }, pending.setCookie);
    expect(viaTotp.status).toBe(200);
    expect(viaTotp.json.token).toBeString();

    // Backup code: accepted once, rejected on reuse.
    const code = backupCodes[0] ?? "";
    const first = await call("/sign-in/email", { email, password });
    const viaBackup = await call("/two-factor/verify-backup-code", { code }, first.setCookie);
    expect(viaBackup.status).toBe(200);
    const second = await call("/sign-in/email", { email, password });
    const reused = await call("/two-factor/verify-backup-code", { code }, second.setCookie);
    expect(reused.status).toBe(401);
    expect(reused.text).not.toContain(code);

    // Disable with the password from a full session.
    const disabled = await call("/two-factor/disable", { password }, viaTotp.setCookie);
    expect(disabled.status).toBe(200);
    expect(await twoFactorEnabled(email)).toBe(false);
    expect(await twoFactorRowCount(email)).toBe(0);
    const plain = await call("/sign-in/email", { email, password });
    expect(plain.json.twoFactorRedirect).toBeUndefined();
    expect(plain.json.token).toBeString();
  }, 20_000);
});
