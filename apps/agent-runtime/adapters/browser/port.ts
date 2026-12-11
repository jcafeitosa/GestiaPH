/**
 * Runtime-agnostic browser port for the agent runtime.
 *
 * Implementations must not leak runtime-specific types (Electron, Playwright
 * handles, CDP sessions) through this interface. Tabs are addressed by opaque
 * string ids issued by `openTab`.
 */

export type TabId = string;

export interface PageSnapshot {
  readonly tabId: TabId;
  readonly url: string;
  readonly title: string;
  /** Visible text of the page, possibly truncated by the implementation. */
  readonly text: string;
}

export interface BrowserPort {
  /** Opens a new tab, optionally navigating it to `url`, and returns its id. */
  openTab(url?: string): Promise<TabId>;
  /** Navigates an existing tab. Rejects with `UnknownTabError` for unknown or closed tabs. */
  navigate(tabId: TabId, url: string): Promise<void>;
  /** Reads the current URL, title and visible text of a tab. */
  readPage(tabId: TabId): Promise<PageSnapshot>;
  /** Clicks the first element matching a CSS selector. */
  click(tabId: TabId, selector: string): Promise<void>;
  /** Types text as keystrokes into the first element matching a CSS selector. */
  type(tabId: TabId, selector: string, text: string): Promise<void>;
  /** Returns a PNG screenshot of the tab's viewport. */
  screenshot(tabId: TabId): Promise<Uint8Array>;
  /** Closes a tab. Closing an already-closed tab is a no-op. */
  closeTab(tabId: TabId): Promise<void>;
  /** Releases every resource held by the port. Idempotent. */
  close(): Promise<void>;
}

export class UnknownTabError extends Error {
  constructor(readonly tabId: TabId) {
    super(`Unknown or closed browser tab: ${tabId}`);
    this.name = "UnknownTabError";
  }
}

export class DisallowedUrlError extends Error {
  constructor(readonly url: string) {
    super(`URL scheme not allowed for browser navigation: ${url}`);
    this.name = "DisallowedUrlError";
  }
}

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

/**
 * Accepts only absolute http(s) URLs. Rejects file:, javascript:, data:, and
 * anything that does not parse, so an agent cannot reach local files or inject
 * script through navigation.
 */
export function assertAllowedUrl(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new DisallowedUrlError(url);
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new DisallowedUrlError(url);
  }
  return parsed;
}
