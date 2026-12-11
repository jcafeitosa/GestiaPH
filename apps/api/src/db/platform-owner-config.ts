// Platform owner for the dev seed. The e-mail is fixed; the password comes only from PLATFORM_OWNER_PASSWORD (local .env,
// never in code, fixtures or logs). Pure, so the rules are unit-tested.
export const PLATFORM_OWNER_EMAIL = "jcafeitosa@icloud.com";
export const PLATFORM_OWNER_MIN_PASSWORD = 12;

export type PlatformOwnerConfig =
  | { status: "missing" }
  | { status: "ready"; email: string; password: string };

export function resolvePlatformOwner(source: { PLATFORM_OWNER_PASSWORD?: string | undefined }): PlatformOwnerConfig {
  const password = source.PLATFORM_OWNER_PASSWORD?.trim();
  if (!password) return { status: "missing" };
  if (password.length < PLATFORM_OWNER_MIN_PASSWORD) {
    throw new Error(`PLATFORM_OWNER_PASSWORD precisa ter pelo menos ${PLATFORM_OWNER_MIN_PASSWORD} caracteres`);
  }
  return { status: "ready", email: PLATFORM_OWNER_EMAIL, password };
}
