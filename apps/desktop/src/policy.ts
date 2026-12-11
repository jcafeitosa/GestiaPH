/**
 * Navigation policy for the GestiaPH desktop shell.
 *
 * Pure functions only: no Electron imports, so the rules are testable with bun:test.
 * The shell may load exactly one origin: the one configured in GESTIAPH_WEB_URL.
 */

export type PolicyDenyReason =
  | "invalid_url"
  | "unsupported_scheme"
  | "credentials_in_url"
  | "origin_mismatch";

export type PolicyDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: PolicyDenyReason };

const LOOPBACK_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Parses and validates the configured platform URL.
 * Throws with a developer-facing message; the caller decides how to show it.
 */
export function parseAllowedWebUrl(raw: string | undefined): URL {
  if (raw === undefined || raw.trim() === "") {
    throw new Error("GESTIAPH_WEB_URL is not set");
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("GESTIAPH_WEB_URL is not a valid absolute URL");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("GESTIAPH_WEB_URL must use http or https");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("GESTIAPH_WEB_URL must not contain credentials");
  }
  // Plain http is only tolerated for local development on loopback.
  if (url.protocol === "http:" && !LOOPBACK_HOSTNAMES.has(url.hostname)) {
    throw new Error("GESTIAPH_WEB_URL must use https outside loopback");
  }

  return url;
}

/**
 * True when a response URL belongs to the platform origin. Compares parsed origins,
 * so IPv6 literals such as [::1] are handled the same way as hostnames.
 */
export function isPlatformOrigin(candidate: string, allowed: URL): boolean {
  try {
    return new URL(candidate).origin === allowed.origin;
  } catch {
    return false;
  }
}

/**
 * Decides whether the shell may navigate to `candidate`.
 * Origin comparison covers scheme, host, and port, so subdomain tricks,
 * parent domains, port changes, and http downgrades are all denied.
 */
export function checkNavigation(candidate: string, allowed: URL): PolicyDecision {
  let target: URL;
  try {
    target = new URL(candidate);
  } catch {
    return { allowed: false, reason: "invalid_url" };
  }

  if (target.protocol !== "https:" && target.protocol !== "http:") {
    return { allowed: false, reason: "unsupported_scheme" };
  }
  if (target.username !== "" || target.password !== "") {
    return { allowed: false, reason: "credentials_in_url" };
  }
  if (target.origin !== allowed.origin) {
    return { allowed: false, reason: "origin_mismatch" };
  }

  return { allowed: true };
}
