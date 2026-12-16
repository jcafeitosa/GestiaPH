import { describe, expect, test } from "bun:test";
import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSmtpSender, EmailProviderNotConfiguredError, resolveEmailSender } from "./email-sender.ts";

const message = {
  to: "owner@example.test",
  subject: "Verifica tu correo",
  text: "Haz clic para verificar",
  verificationUrl: "https://app.test/verify?token=abc",
};

describe("resolveEmailSender", () => {
  const gmail = { user: "bot@gmail.test", appPassword: "app-pass", from: "GestiaPH <bot@gmail.test>" };

  test.each(["staging", "Production", "constructor", "__proto__", ""])(
    "refuses NODE_ENV=%p even when Gmail is configured",
    (nodeEnv) => {
      expect(() => resolveEmailSender(nodeEnv, "/unused", gmail)).toThrow(EmailProviderNotConfiguredError);
    },
  );

  test("production without Gmail credentials names every missing variable", () => {
    expect(() => resolveEmailSender("production", "/unused", { user: "", appPassword: "", from: "" })).toThrow(
      "NODE_ENV=production requiere GMAIL_USER, GMAIL_APP_PASSWORD, EMAIL_FROM para el correo Gmail",
    );
  });

  test("production names only the missing Gmail variable", () => {
    expect(() => resolveEmailSender("production", "/unused", { ...gmail, appPassword: "" })).toThrow(
      "NODE_ENV=production requiere GMAIL_APP_PASSWORD para el correo Gmail",
    );
  });

  test("production boots with the Gmail adapter when credentials are set", () => {
    expect(() => resolveEmailSender("production", "/unused", gmail)).not.toThrow();
  });

  test.each(["development", "test"])("writes verification links to the outbox for NODE_ENV=%s", async (nodeEnv) => {
    const file = join(tmpdir(), `gestiaph-outbox-${crypto.randomUUID()}.jsonl`);
    try {
      await resolveEmailSender(nodeEnv, file).sendVerificationEmail(message);
      const line = JSON.parse((await readFile(file, "utf8")).trim());
      expect(line).toMatchObject({ to: message.to, verificationUrl: message.verificationUrl });
    } finally {
      await rm(file, { force: true });
    }
  });
});

describe("createSmtpSender", () => {
  test("rejects with a timeout error when the provider never answers, so the caller is not held", async () => {
    const transport = { sendMail: () => new Promise<unknown>(() => {}) };
    const send = createSmtpSender(transport, "GestiaPH <bot@gmail.test>", { timeoutMs: 50 }).sendVerificationEmail(message);
    const outcome = await Promise.race([
      send.then(() => "resolved", (error: unknown) => (error instanceof Error ? error.name : "other")),
      new Promise<string>((resolve) => setTimeout(() => resolve("still pending"), 1000)),
    ]);
    expect(outcome).toBe("EmailTimeoutError");
  });

  test("sends the verification message through the transport with the configured sender", async () => {
    const sent: unknown[] = [];
    const transport = {
      sendMail: async (mail: unknown) => {
        sent.push(mail);
        return {};
      },
    };
    await createSmtpSender(transport, "GestiaPH <bot@gmail.test>").sendVerificationEmail(message);
    expect(sent).toEqual([
      { from: "GestiaPH <bot@gmail.test>", to: message.to, subject: message.subject, text: message.text },
    ]);
  });

  test("sends the password reset message through the same transport", async () => {
    const sent: unknown[] = [];
    const transport = {
      sendMail: async (mail: unknown) => {
        sent.push(mail);
        return {};
      },
    };
    const reset = { to: message.to, subject: "Restablecer contraseña", text: "Enlace", resetUrl: "https://app.test/r" };
    await createSmtpSender(transport, "GestiaPH <bot@gmail.test>").sendPasswordResetEmail(reset);
    expect(sent).toEqual([{ from: "GestiaPH <bot@gmail.test>", to: reset.to, subject: reset.subject, text: reset.text }]);
  });

  test("sends the invitation message through the same transport", async () => {
    const sent: unknown[] = [];
    const transport = {
      sendMail: async (mail: unknown) => {
        sent.push(mail);
        return {};
      },
    };
    const invitation = { to: message.to, subject: "Lo invitaron — GestiaPH", text: "Invitación", invitationUrl: "https://app.test/invitacion?token=i" };
    await createSmtpSender(transport, "GestiaPH <bot@gmail.test>").sendInvitationEmail(invitation);
    expect(sent).toEqual([{ from: "GestiaPH <bot@gmail.test>", to: invitation.to, subject: invitation.subject, text: invitation.text }]);
  });
});
