import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { twoFactor } from "better-auth/plugins";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { authDb } from "../db/client.ts";
import * as schema from "../db/schema.ts";
import { env } from "../env.ts";
import { type EmailSender, resolveEmailSender } from "./email-sender.ts";
import { logError } from "../observability/logger.ts";

/** TOTP issuer shown in authenticator apps (M2 D-2). */
export const TWO_FACTOR_ISSUER = "GestiaPH";

/** Rate limits (seconds, max) per path. Sign-in, sign-up, reset, verification mail and 2FA codes are the brute-force surfaces. */
export const AUTH_RATE_LIMIT_RULES = {
  "/sign-in/email": { window: 900, max: 5 },
  "/sign-up/email": { window: 900, max: 5 },
  "/request-password-reset": { window: 900, max: 3 },
  "/send-verification-email": { window: 900, max: 3 },
  "/reset-password": { window: 900, max: 3 },
  "/two-factor/*": { window: 300, max: 5 },
} as const;

/**
 * Every state-changing auth request must come from a trusted origin, cookie or not. Better Auth checks the origin
 * only when a request carries cookies, so a cookieless cross-site sign-in would reach the handler otherwise.
 */
const requireTrustedOrigin = createAuthMiddleware(async (ctx) => {
  const request = ctx.request;
  if (!request || request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") return;
  const origin = request.headers.get("origin");
  if (!origin || !ctx.context.isTrustedOrigin(origin)) {
    throw APIError.from("FORBIDDEN", { code: "INVALID_ORIGIN", message: "Invalid origin" });
  }
});

export function createAuth({
  emailSender,
  rateLimitEnabled = env.NODE_ENV !== "test",
}: {
  emailSender: EmailSender;
  /** On by default outside the test runner, so the suites are not throttled by their own sign-ins. */
  rateLimitEnabled?: boolean;
}) {
  return betterAuth({
    appName: TWO_FACTOR_ISSUER,
    database: drizzleAdapter(authDb, {
      provider: "pg",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      // Password policy (RF-172, #444): minimum 12 characters for every account, matching the seed and
      // resident-credential policies. The library default was 8. Maximum stays the library default (128).
      minPasswordLength: 12,
      // Token lifetime: library default (resetPasswordTokenExpiresIn, 3600 s in 1.7.30). Recovery policy is pending (M2).
      // Copy below is provisional es-CO; final text waits for the recovery policy.
      sendResetPassword: async ({ user, url }) => {
        // Not awaited, per the Better Auth docs, so response time does not reveal whether the account exists.
        // The URL carries the token: it never goes to logs.
        void emailSender
          .sendPasswordResetEmail({
            to: user.email,
            subject: "Restablezca su contraseña — GestiaPH",
            text: `Hola ${user.name},\n\nRecibimos una solicitud para restablecer la contraseña de su cuenta en GestiaPH:\n${url}\n\nSi no la solicitó, ignore este mensaje.`,
            resetUrl: url,
          })
          .catch((error: unknown) => {
            logError("auth_password_reset_email_failed", {}, error);
          });
      },
      revokeSessionsOnPasswordReset: true,
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60, // 1 hour
      // Not awaited (RF-072): the sign-up response must not wait on the mail provider. A failed delivery is logged;
      // the user can ask for a new verification e-mail.
      sendVerificationEmail: async ({ user, url }) => {
        void emailSender
          .sendVerificationEmail({
            to: user.email,
            subject: "Verifique su correo electrónico — GestiaPH",
            text: `Hola ${user.name},\n\nConfirme su correo para iniciar sesión en GestiaPH:\n${url}\n\nEl enlace vence en 1 hora. Si no creó esta cuenta, ignore este mensaje.`,
            verificationUrl: url,
          })
          .catch((error: unknown) => {
            logError("auth_verification_email_failed", {}, error);
          });
      },
    },
    session: {
      // Session lifetime (RF-172, #444): 24 hours idle, refreshed on activity after 12 hours. The review
      // finding was a fixed 7-day session; an idle stolen session now dies within a day, while an active
      // user is refreshed transparently and is not logged out mid-work.
      expiresIn: 60 * 60 * 24, // 1 day
      updateAge: 60 * 60 * 12, // 12 hours
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5, // 5 minutes
      },
    },
    // MFA (M2 D-2): TOTP + backup codes. Enabling only takes effect after a valid TOTP code (skipVerificationOnEnable
    // stays false). Mandatory for platform roles is enforced in modules/platform/guard.ts.
    plugins: [twoFactor({ issuer: TWO_FACTOR_ISSUER })],
    hooks: {
      before: requireTrustedOrigin,
    },
    // Shared across instances: the rate_limit table, not process memory.
    rateLimit: {
      enabled: rateLimitEnabled,
      storage: "database",
      window: 60,
      max: 100,
      customRules: AUTH_RATE_LIMIT_RULES,
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: [env.BETTER_AUTH_URL, env.WEB_ORIGIN],
    advanced: {
      // Production origins are https (assertServerEnv), so session cookies must carry Secure there; dev/test
      // serve plain http on localhost, where a Secure cookie would never be sent back.
      useSecureCookies: env.NODE_ENV === "production",
      ipAddress: {
        // Only X-Real-IP: the reverse proxy overwrites it from $remote_addr (see tenant/audit.ts), while
        // X-Forwarded-For is appended to and its first entry is client-controlled. The library default trusts
        // X-Forwarded-For, which would let a client rotate its rate-limit bucket at will.
        ipAddressHeaders: ["x-real-ip"],
      },
      cookiePrefix: "gestiaph",
      crossSubDomainCookies: {
        enabled: false,
      },
      // Explicit, so the CSRF and origin checks hold in every environment. Better Auth skips them by default under
      // NODE_ENV=test, which would leave the suites blind to them.
      disableOriginCheck: false,
      disableCSRFCheck: false,
    },
  });
}

// Throws at import when NODE_ENV=production and no provider is wired (fail-fast boot).
export const emailSender = resolveEmailSender(env.NODE_ENV, env.EMAIL_OUTBOX_FILE);
export const auth = createAuth({ emailSender });

export type Session = typeof auth.$Infer.Session;
export type User = Session["user"];