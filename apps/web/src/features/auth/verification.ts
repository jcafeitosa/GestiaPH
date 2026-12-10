import { safeNext } from "./safe-next.ts";

/**
 * Where the API sends the browser after it verifies the email. The API only accepts
 * callbackURL values on a trusted origin, which is the web origin the user is on.
 * Failures come back as `?error=TOKEN_EXPIRED` or `?error=INVALID_TOKEN` on this URL.
 * `next` keeps the post-login destination (e.g. an invitation) across verification.
 */
export function verificationCallbackUrl(next: string | null = null): string {
  const url = new URL("/entrar", window.location.origin);
  url.searchParams.set("verificado", "1");
  if (next) url.searchParams.set("next", safeNext(next));
  return url.toString();
}
