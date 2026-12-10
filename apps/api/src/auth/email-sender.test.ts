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

  test("writes password reset and invitation links to the outbox", async () => {
    const file = join(tmpdir(), `gestiaph-outbox-${crypto.randomUUID()}.jsonl`);
    const sender = resolveEmailSender("test", file);
    try {
      await sender.sendPasswordResetEmail({
        to: message.to,
        subject: "Restablezca su contraseña — GestiaPH",
        text: "Enlace de restablecimiento",
        resetUrl: "https://app.test/restablecer?token=reset-1",
      });
      await sender.sendInvitationEmail({
        to: message.to,
        subject: "Lo invitaron a Conjunto Test — GestiaPH",
        text: "Invitación",
        invitationUrl: "https://app.test/invitacion?token=invite-1",
      });
      const lines = (await readFile(file, "utf8")).trim().split("\n").map((line) => JSON.parse(line));
      expect(lines).toMatchObject([
        { resetUrl: "https://app.test/restablecer?token=reset-1" },
        { invitationUrl: "https://app.test/invitacion?token=invite-1" },
      ]);
    } finally {
      await rm(file, { force: true });
    }
  });
});

describe("createSmtpSender", () => {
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

  test("sends password reset and invitation messages through the transport", async () => {
    const sent: { subject: string }[] = [];
    const transport = {
      sendMail: async (mail: { subject: string }) => {
        sent.push(mail);
        return {};
      },
    };
    const sender = createSmtpSender(transport, "GestiaPH <bot@gmail.test>");
    await sender.sendPasswordResetEmail({
      to: message.to,
      subject: "Restablezca su contraseña — GestiaPH",
      text: "Enlace de restablecimiento",
      resetUrl: "https://app.test/restablecer?token=reset-1",
    });
    await sender.sendInvitationEmail({
      to: message.to,
      subject: "Lo invitaron a Conjunto Test — GestiaPH",
      text: "Invitación",
      invitationUrl: "https://app.test/invitacion?token=invite-1",
    });
    expect(sent.map((mail) => mail.subject)).toEqual([
      "Restablezca su contraseña — GestiaPH",
      "Lo invitaron a Conjunto Test — GestiaPH",
    ]);
  });
});
