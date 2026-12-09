import { appendFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type VerificationEmail = {
  to: string;
  subject: string;
  text: string;
  verificationUrl: string;
};

/** Port for outgoing mail. The repo ships no provider; a real adapter implements this interface. */
export interface EmailSender {
  sendVerificationEmail(message: VerificationEmail): Promise<void>;
}

export class EmailProviderNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailProviderNotConfiguredError";
  }
}

/** Development and test sender: appends each message as one JSON line. Nothing leaves the machine. */
export function createOutboxSender(file: string): EmailSender {
  return {
    async sendVerificationEmail(message) {
      await appendFile(file, `${JSON.stringify({ sentAt: new Date().toISOString(), ...message })}\n`);
    },
  };
}

/**
 * Production refuses to boot without a provider, so verification links are never silently dropped.
 * Non-production uses the local outbox.
 */
export function resolveEmailSender(nodeEnv: string, outboxFile: string): EmailSender {
  if (nodeEnv === "production") {
    throw new EmailProviderNotConfiguredError(
      "NODE_ENV=production requiere un proveedor de correo y el repo no incluye ninguno (implemente EmailSender en src/auth/email-sender.ts)",
    );
  }
  return createOutboxSender(outboxFile);
}

/** Local outbox path. Override with EMAIL_OUTBOX_FILE. */
export const DEV_OUTBOX_FILE = process.env.EMAIL_OUTBOX_FILE ?? join(tmpdir(), "gestiaph-email-outbox.jsonl");
