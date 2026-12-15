const SENTINEL_ORIGIN = "http://local.invalid";

/**
 * Accepts only same-origin paths for the `next` redirect. The value is resolved against a
 * sentinel origin, so browser normalisation (tabs, newlines, backslashes) cannot turn it into
 * a protocol-relative or absolute URL that leaves the app.
 */
export function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/")) return "/";
  let url: URL;
  try {
    url = new URL(raw, SENTINEL_ORIGIN);
  } catch {
    return "/";
  }
  if (url.origin !== SENTINEL_ORIGIN) return "/";
  return url.pathname + url.search + url.hash;
}

/** Auth-entry pages: a `next` pointing back at one of them would bounce login → login. */
const AUTH_ENTRY_PATHS: { [path: string]: true } = { "/entrar": true, "/registro": true, "/mfa": true, "/cadastro": true };

/**
 * Sign-in URL for the current in-app path, carrying it as `next` so login (or a 401 bounce)
 * returns the user to the deep link they were on. "/" and the auth-entry pages carry no
 * `next`: after sign-in they land on "/" anyway, via safeNext's fallback.
 */
export function loginPathFor(rawCurrentPath: string): string {
  const next = safeNext(rawCurrentPath);
  const pathname = next.split(/[?#]/)[0] ?? next;
  if (next === "/" || Object.hasOwn(AUTH_ENTRY_PATHS, pathname)) return "/entrar";
  return `/entrar?next=${encodeURIComponent(next)}`;
}
