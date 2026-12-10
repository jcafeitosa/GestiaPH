/*
 * The invitation token travels in the URL fragment: /proveedor/invitacion#<token> (B3). A fragment is never sent to the
 * server, so it stays out of access logs, proxy logs and Referer headers. The page reads it once and then removes it
 * from the address bar, so the token is not left in history or in a bookmark the vendor may share.
 */

/** Token from a location.hash value ("#<token>"). Base64url tokens need no decoding. Empty when absent. */
export function tokenFromFragment(hash: string): string {
  return (hash.startsWith("#") ? hash.slice(1) : hash).trim();
}

/** Minimal window shape used here, so the rule can be tested without a browser. */
type FragmentWindow = {
  location: { hash: string; pathname: string; search: string };
  history: { state: unknown; replaceState: (state: unknown, unused: string, url: string) => void };
};

/** Removes the fragment from the address bar and keeps the path and query. Idempotent. */
export function clearTokenFragment(win: FragmentWindow): void {
  if (win.location.hash === "") return;
  win.history.replaceState(win.history.state, "", `${win.location.pathname}${win.location.search}`);
}
