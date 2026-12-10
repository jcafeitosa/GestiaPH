import { appendFile } from "node:fs/promises";
import { createTransport } from "nodemailer";
import { DEV_NODE_ENVS, env } from "../env.ts";

export type VerificationEmail = {
  to: string;
  subject: string;
  text: string;
  verificationUrl: string;
};

export type PasswordResetEmail = {
  to: string;
  subject: string;
  text: string;
  resetUrl: string;
};

export type InvitationEmail = {
  to: string;
  subject: string;
  text: string;
  invitationUrl: string;
};

/** Port for outgoing mail. Production sends through Gmail SMTP; development and test use the local outbox. */
export interface EmailSender {
  sendVerificationEmail(message: VerificationEmail): Promise<void>;
  sendPasswordResetEmail(message: PasswordResetEmail): Promise<void>;
  sendInvitationEmail(message: InvitationEmail): Promise<void>;
}

export class EmailProviderNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailProviderNotConfiguredError";
  }
}

/** Development and test sender: appends each message as one JSON line. Nothing leaves the machine. */
export function createOutboxSender(file: string): EmailSender {
  const append = (message: VerificationEmail | PasswordResetEmail | InvitationEmail) =>
    appendFile(file, `${JSON.stringify({ sentAt: new Date().toISOString(), ...message })}\n`);
  return {
    async sendVerificationEmail(message) {
      await append(message);
    },
    async sendPasswordResetEmail(message) {
      await append(message);
    },
    async sendInvitationEmail(message) {
      await append(message);
    },
  };
}

/** Adapter over any transport with sendMail(); injectable so tests never open a socket. */
export type MailTransport = {
  sendMail(message: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
};

export function createSmtpSender(transport: MailTransport, from: string): EmailSender {
  const send = (message: { to: string; subject: string; text: string }) =>
    transport.sendMail({ from, to: message.to, subject: message.subject, text: message.text });
  return {
    async sendVerificationEmail(message) {
      await send(message);
    },
    async sendPasswordResetEmail(message) {
      await send(message);
    },
    async sendInvitationEmail(message) {
      await send(message);
    },
  };
}

/** Gmail SMTP with an app password. See https://nodemailer.com/usage/using-gmail/ */
export type GmailConfig = { user: string; appPassword: string; from: string };

export function createGmailSender(config: GmailConfig): EmailSender {
  const transport = createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: config.user, pass: config.appPassword },
  });
  return createSmtpSender(transport, config.from);
}

function gmailConfigFromEnv(): GmailConfig {
  return { user: env.GMAIL_USER, appPassword: env.GMAIL_APP_PASSWORD, from: env.EMAIL_FROM };
}

/**
 * Dev and test write verification links to the local outbox. Production sends through Gmail and refuses
 * to boot without its credentials. Any other NODE_ENV (staging, unset, a typo) refuses to boot too.
 */
export function resolveEmailSender(
  nodeEnv: string,
  outboxFile: string,
  gmail: GmailConfig = gmailConfigFromEnv(),
): EmailSender {
  if (DEV_NODE_ENVS[nodeEnv] === true) return createOutboxSender(outboxFile);
  if (nodeEnv !== "production") {
    throw new EmailProviderNotConfiguredError(
      `NODE_ENV=${nodeEnv} no tiene proveedor de correo; use development, test o production`,
    );
  }
  const missing = [
    gmail.user ? null : "GMAIL_USER",
    gmail.appPassword ? null : "GMAIL_APP_PASSWORD",
    gmail.from ? null : "EMAIL_FROM",
  ].filter((name): name is string => name !== null);
  if (missing.length > 0) {
    throw new EmailProviderNotConfiguredError(`NODE_ENV=production requiere ${missing.join(", ")} para el correo Gmail`);
  }
  return createGmailSender(gmail);
}
