/**
 * Preload script for the GestiaPH desktop shell.
 *
 * Exposes NOTHING by default. The renderer loads the GestiaPH web platform,
 * so it gets no bridge to the local machine unless a capability is added on purpose.
 *
 * Capabilities are added one by one. Each one needs:
 *   1. A design note and a risk review (high-risk modes stay off by default).
 *   2. An audit entry: what is exposed, to which origin, and why.
 *   3. A narrow, typed contextBridge.exposeInMainWorld API.
 *   4. A test for the rule the capability depends on.
 *
 * Sandboxed preloads cannot require local modules, so this file is self-contained.
 * The constants below must match csp.ts; preload.test.ts fails if they drift.
 */

/** Must equal CSP_ARG_PREFIX in csp.ts. */
export const CSP_ARG_PREFIX = "--gestiaph-csp=";

/** Must equal DENY_ALL_CSP in csp.ts. */
export const DENY_ALL_CSP = "default-src 'none'; frame-ancestors 'none'";

/** Reads the policy the main process passed in argv, or the deny-all policy. */
export function resolveFallbackPolicy(argv: readonly string[]): string {
  const arg = argv.find((value) => value.startsWith(CSP_ARG_PREFIX));
  if (arg === undefined) {
    return DENY_ALL_CSP;
  }
  try {
    return decodeURIComponent(arg.slice(CSP_ARG_PREFIX.length));
  } catch {
    return DENY_ALL_CSP;
  }
}

/**
 * Fallback only: the main process sends the same policy as a response header.
 * If the document has no head or root element yet, the meta tag is added on DOMContentLoaded
 * instead of throwing.
 */
export function applyFallbackCsp(doc: Document, argv: readonly string[]): void {
  const policy = resolveFallbackPolicy(argv);
  const insert = (): boolean => {
    const target = doc.head ?? doc.documentElement;
    if (!target) {
      return false;
    }
    const meta = doc.createElement("meta");
    meta.httpEquiv = "Content-Security-Policy";
    meta.content = policy;
    target.prepend(meta);
    return true;
  };
  if (!insert()) {
    doc.addEventListener("DOMContentLoaded", () => {
      insert();
    }, { once: true });
  }
}

// Runs in the sandboxed preload. Under bun test there is no document, so this is skipped.
if (typeof document !== "undefined") {
  applyFallbackCsp(document, process.argv);
}
