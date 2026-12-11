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
 */

// Sandboxed preloads cannot require local modules, so this file does not import csp.ts.
// The prefix must match CSP_ARG_PREFIX in csp.ts.
const CSP_ARG_PREFIX = "--gestiaph-csp=";

/**
 * Fallback only: the main process sends the same policy as a response header.
 * If the argument is missing or cannot be decoded, the page gets a deny-all policy.
 */
function applyFallbackCsp(): void {
  const arg = process.argv.find((value) => value.startsWith(CSP_ARG_PREFIX));
  let policy = "default-src 'none'; frame-ancestors 'none'";
  if (arg !== undefined) {
    try {
      policy = decodeURIComponent(arg.slice(CSP_ARG_PREFIX.length));
    } catch {
      // keep the deny-all policy
    }
  }
  const meta = document.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  meta.content = policy;
  (document.head ?? document.documentElement).prepend(meta);
}

applyFallbackCsp();

// Intentionally empty otherwise: no contextBridge API is exposed in this scaffold.
export {};
