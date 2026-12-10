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
