import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { twoFactor } from "better-auth/plugins";
import { db } from "../db/client.ts";
import * as schema from "../db/schema.ts";
import { sendEmail } from "../email/mailer.ts";
import { env } from "../env.ts";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url }) => {
      // Not awaited, so response time does not reveal whether the e-mail belongs to an account.
      void sendEmail({
        to: user.email,
        subject: "Restablecer tu contraseña de GestiaPH",
        text: `Recibimos una solicitud para restablecer tu contraseña.\n\nUsa este enlace: ${url}\n\nSi no fue tu solicitud, ignora este mensaje.`,
      }).catch((error: unknown) => console.error("reset-password email failed", error));
    },
  },
  plugins: [twoFactor({ issuer: "GestiaPH" })],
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
  trustedOrigins: [env.BETTER_AUTH_URL, env.WEB_ORIGIN, env.PUBLIC_SITE_URL],
  advanced: {
    cookiePrefix: "gestiaph",
    crossSubDomainCookies: {
      enabled: false,
    },
  },
});

export type Session = typeof auth.$Infer.Session;
export type User = Session["user"];
