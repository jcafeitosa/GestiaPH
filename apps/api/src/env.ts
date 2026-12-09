// Required values are read lazily: importing this module never fails, only using a missing value does.
function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

export const env = {
  get DATABASE_URL() {
    return required("DATABASE_URL");
  },
  get BETTER_AUTH_URL() {
    return required("BETTER_AUTH_URL");
  },
  get BETTER_AUTH_SECRET() {
    return required("BETTER_AUTH_SECRET");
  },
  get WEB_ORIGIN() {
    return required("WEB_ORIGIN");
  },
  get PUBLIC_SITE_URL() {
    return required("PUBLIC_SITE_URL");
  },
  get PUBLIC_APP_URL() {
    return required("PUBLIC_APP_URL");
  },
  // Only required when RESEND_API_KEY is set (see email/mailer.ts).
  get EMAIL_FROM() {
    return required("EMAIL_FROM");
  },
  // Inbox that receives demo requests from POST /v1/public/contact.
  get CONTACT_INBOX() {
    return required("CONTACT_INBOX");
  },
  RESEND_API_KEY: process.env.RESEND_API_KEY?.trim() ?? "",
  GESTIAPH_E0_DEV_AUTH: process.env.GESTIAPH_E0_DEV_AUTH === "1",
  API_PUBLIC_URL: process.env.API_PUBLIC_URL ?? "",
  NODE_ENV: process.env.NODE_ENV ?? "development",
} as const;
