// Required values are read lazily: importing this module never fails, only using a missing value does.
// Flags and the production boot checks are read once, when this module loads.
function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

const NODE_ENV = process.env.NODE_ENV ?? "production";
/** Dev-only behaviour (dev auth, the email outbox, the seed) is allowed only for these values. Unset counts as production. */
export const DEV_NODE_ENVS: Record<string, true> = { development: true, test: true };
const IS_DEV = DEV_NODE_ENVS[NODE_ENV] === true;
const DEV_AUTH = process.env.GESTIAPH_E0_DEV_AUTH === "1";
const WEB_ORIGIN = process.env.WEB_ORIGIN?.trim() || (IS_DEV ? "http://localhost:5173" : "");

if (DEV_AUTH && !IS_DEV) {
  throw new Error(`GESTIAPH_E0_DEV_AUTH=1 requires NODE_ENV=development or test (got NODE_ENV=${process.env.NODE_ENV ?? "(unset)"})`);
}
if (!IS_DEV && !WEB_ORIGIN) {
  throw new Error("WEB_ORIGIN is required outside NODE_ENV=development or test");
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
  get PUBLIC_SITE_URL() {
    return required("PUBLIC_SITE_URL");
  },
  get PUBLIC_APP_URL() {
    return required("PUBLIC_APP_URL");
  },
  TEST_DATABASE_URL: process.env.TEST_DATABASE_URL?.trim() ?? "",
  GMAIL_USER: process.env.GMAIL_USER?.trim() ?? "",
  GMAIL_APP_PASSWORD: process.env.GMAIL_APP_PASSWORD?.trim() ?? "",
  EMAIL_FROM: process.env.EMAIL_FROM?.trim() ?? "",
  WEB_ORIGIN,
  GESTIAPH_E0_DEV_AUTH: DEV_AUTH,
  API_PUBLIC_URL: process.env.API_PUBLIC_URL ?? "",
  NODE_ENV,
} as const;
