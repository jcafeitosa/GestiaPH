import { Resend } from "resend";
import { env } from "../env.ts";

export type OutgoingEmail = { to: string; subject: string; text: string };

// Without RESEND_API_KEY the message is logged instead of sent. That is development only:
// production refuses to start a send without a key rather than silently dropping mail.
export async function sendEmail(message: OutgoingEmail): Promise<void> {
  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is required in production");
    console.info(`[email:dev] to=${message.to} subject=${message.subject}\n${message.text}`);
    return;
  }
  const { error } = await new Resend(env.RESEND_API_KEY).emails.send({
    from: env.EMAIL_FROM,
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
  if (error) throw new Error(`Resend rejected the email: ${error.name}`);
}
