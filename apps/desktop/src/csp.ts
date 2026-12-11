/**
 * Content Security Policy for the GestiaPH desktop shell.
 *
 * Pure functions only, so the policy can be tested with bun:test. The policy
 * allows the platform origin and nothing else. Invalid configuration fails
 * closed to DENY_ALL_CSP.
 */

import { parseAllowedWebUrl } from "./policy";

/** Used when the platform origin is missing or invalid. Loads nothing. */
export const DENY_ALL_CSP = "default-src 'none'; frame-ancestors 'none'";

/** Prefix for passing the policy to the preload through process.argv. */
export const CSP_ARG_PREFIX = "--gestiaph-csp=";

/**
 * Builds the CSP string for the platform origin given in GESTIAPH_WEB_URL.
 * No 'unsafe-eval', no 'unsafe-inline' for scripts, and no remote source other
 * than the platform origin.
 */
export function buildContentSecurityPolicy(platformUrl: string | undefined): string {
  let origin: string;
  try {
    origin = parseAllowedWebUrl(platformUrl).origin;
  } catch {
    return DENY_ALL_CSP;
  }

  return [
    "default-src 'self'",
    `script-src ${origin}`,
    `style-src ${origin}`,
    `connect-src ${origin}`,
    `img-src ${origin}`,
    `font-src ${origin}`,
    `frame-src ${origin}`,
    `form-action ${origin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * Adds the policy to response headers without dropping the platform's own CSP.
 * Several CSP headers are enforced together, so the stricter rule wins.
 */
export function withContentSecurityPolicyHeader(
  headers: Record<string, string[]>,
  policy: string,
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  let matched = false;
  for (const [name, values] of Object.entries(headers)) {
    if (name.toLowerCase() === "content-security-policy") {
      result[name] = [...values, policy];
      matched = true;
    } else {
      result[name] = values;
    }
  }
  if (!matched) {
    result["Content-Security-Policy"] = [policy];
  }
  return result;
}

/** Reads the policy the main process passed to the preload, or undefined. */
export function readCspFromArgv(argv: readonly string[]): string | undefined {
  const arg = argv.find((value) => value.startsWith(CSP_ARG_PREFIX));
  if (arg === undefined) {
    return undefined;
  }
  try {
    return decodeURIComponent(arg.slice(CSP_ARG_PREFIX.length));
  } catch {
    return undefined;
  }
}
