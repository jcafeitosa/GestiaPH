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

/**
 * Keeps the token for the rest of the tab's session (sessionStorage), so a reload keeps the link after the fragment has
 * been removed from the address bar (spec M43 §6, B3). sessionStorage is per tab and is cleared when the tab closes; it
 * is not shared with other tabs or sessions. It is readable by script on this origin, so the CSP's no-inline,
 * same-origin script rule is what keeps it safe. The token is forgotten after a successful submission.
 */
export const VENDOR_TOKEN_STORAGE_KEY = "gestiaph.vendorInvitationToken";

/** The part of Storage used here, so the rule can be tested without a browser. */
export type TokenStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function storeInvitationToken(store: TokenStore, token: string): void {
  try {
    store.setItem(VENDOR_TOKEN_STORAGE_KEY, token);
  } catch {
    // Storage can be unavailable (privacy modes). The token then lives in page state only, as before.
  }
}

/** The token kept for this tab, or "" when there is none or storage is unavailable. */
export function readStoredInvitationToken(store: TokenStore): string {
  try {
    return store.getItem(VENDOR_TOKEN_STORAGE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

export function forgetInvitationToken(store: TokenStore): void {
  try {
    store.removeItem(VENDOR_TOKEN_STORAGE_KEY);
  } catch {
    // Nothing to forget when storage is unavailable.
  }
}
