import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db/client.ts";
import * as schema from "../db/schema.ts";
import { env } from "../env.ts";
import { DEV_OUTBOX_FILE, type EmailSender, resolveEmailSender } from "./email-sender.ts";

export function createAuth({ emailSender }: { emailSender: EmailSender }) {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60, // 1 hour
      sendVerificationEmail: async ({ user, url }) => {
        await emailSender.sendVerificationEmail({
          to: user.email,
          subject: "Verifique su correo electrónico — GestiaPH",
          text: `Hola ${user.name},\n\nConfirme su correo para iniciar sesión en GestiaPH:\n${url}\n\nEl enlace vence en 1 hora. Si no creó esta cuenta, ignore este mensaje.`,
          verificationUrl: url,
        });
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // 1 day
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5, // 5 minutes
      },
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: [env.BETTER_AUTH_URL, env.WEB_ORIGIN],
    advanced: {
      cookiePrefix: "gestiaph",
      crossSubDomainCookies: {
        enabled: false,
      },
    },
  });
}

// Throws at import when NODE_ENV=production and no provider is wired (fail-fast boot).
export const auth = createAuth({
  emailSender: resolveEmailSender(env.NODE_ENV, DEV_OUTBOX_FILE),
});

export type Session = typeof auth.$Infer.Session;
export type User = Session["user"];