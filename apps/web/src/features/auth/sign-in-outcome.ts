/**
 * Decides what the login form does with a sign-in result. Kept free of React so the error and
 * second-factor branches can be tested directly.
 */
export type SignInOutcome =
  | { kind: "unverified" }
  | { kind: "error" }
  | { kind: "second-factor" }
  | { kind: "signed-in" };

export function signInOutcome(
  result: { data?: unknown; error?: { status?: number } | null },
): SignInOutcome {
  if (result.error) {
    // The API answers 403 while the account's email is not verified yet.
    return result.error.status === 403 ? { kind: "unverified" } : { kind: "error" };
  }
  const data = result.data;
  if (data && typeof data === "object" && "twoFactorRedirect" in data && data.twoFactorRedirect === true) {
    return { kind: "second-factor" };
  }
  return { kind: "signed-in" };
}

/** Backup codes are typed without spaces or dashes, in either case. */
export function normalizeBackupCode(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}
