import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db/client.ts";
import * as schema from "../db/schema.ts";
import { env } from "../env.ts";
import { type EmailSender, resolveEmailSender } from "./email-sender.ts";

export function createAuth({ emailSender }: { emailSender: EmailSender }) {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      resetPasswordTokenExpiresIn: 60 * 60, // 1 hour
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        const resetUrl = `${env.WEB_ORIGIN}/restablecer?token=${encodeURIComponent(token)}`;
        await emailSender.sendPasswordResetEmail({
          to: user.email,
          subject: "Restablezca su contraseña — GestiaPH",
          text: `Hola,\n\nRecibimos una solicitud para restablecer la contraseña de su cuenta en GestiaPH. Abra este enlace para crear una nueva contraseña:\n${resetUrl}\n\nEl enlace vence en 1 hora. Si no solicitó este cambio, ignore este mensaje; su contraseña no cambiará.`,
          resetUrl,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60, // 1 hour
      sendVerificationEmail: async ({ user, url }) => {
        await emailSender.sendVerificationEmail({
          to: user.email,
          subject: "Verifique su correo electrónico — GestiaPH",
          text: `Hola,\n\nConfirme su correo para iniciar sesión en GestiaPH:\n${url}\n\nEl enlace vence en 1 hora. Si no creó esta cuenta, ignore este mensaje.`,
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
      backgroundTasks: {
        // Reset and verification mail run off the request path, so response timing does not reveal whether an account exists.
        handler: () => undefined,
      },
    },
  });
}

// Throws at import when NODE_ENV=production and no provider is wired (fail-fast boot).
export const emailSender = resolveEmailSender(env.NODE_ENV, env.EMAIL_OUTBOX_FILE);

export const auth = createAuth({ emailSender });

export type Session = typeof auth.$Infer.Session;
export type User = Session["user"];