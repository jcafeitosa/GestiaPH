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
  /** Clicks the first element matching a CSS selector. Engine selectors are rejected. */
  click(tabId: TabId, selector: string): Promise<void>;
  /** Types text as keystrokes into the first element matching a CSS selector. Engine selectors are rejected. */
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
    super(`URL not allowed for browser navigation: ${url}`);
    this.name = "DisallowedUrlError";
  }
}

export class InvalidSelectorError extends Error {
  constructor(readonly selector: string, reason: string) {
    super(`Selector rejected (${reason}); only plain CSS selectors are accepted: ${selector}`);
    this.name = "InvalidSelectorError";
  }
}

export class BrowserLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BrowserLimitError";
  }
}

/**
 * Network policy for browser navigation. Deny by default: a host is reachable
 * only if it matches an entry of `allowedHosts` (exact name, or a subdomain of
 * an entry). Loopback, private, link-local and other non-public addresses are
 * denied even when listed, so the allow-list cannot open the internal network.
 */
export interface UrlPolicy {
  readonly allowedHosts?: readonly string[];
}

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const SINGLE_LABEL_OR_LOCAL_SUFFIXES = [".localhost", ".local", ".localdomain", ".internal", ".home.arpa", ".lan"];

/** Lowercases a hostname, strips IPv6 brackets and trailing dots. */
export function normalizeHost(raw: string): string {
  let host = raw.trim().toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  while (host.endsWith(".")) host = host.slice(0, -1);
  return host;
}

/**
 * Parses a comma-separated allow-list, such as the value of
 * `BROWSER_ALLOWED_HOSTS`. Entries are bare hostnames: no scheme, port, path,
 * wildcard or credentials. Undefined or blank input yields an empty list.
 */
export function parseAllowedHosts(raw: string | undefined): string[] {
  if (raw === undefined) return [];
  const entries = raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  for (const entry of entries) {
    if (/[/:@*\s]/.test(entry)) throw new Error(`Invalid host in browser allow-list: ${entry}`);
  }
  return entries.map(normalizeHost);
}

function parseIPv4(host: string): number[] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return null;
  const octets = match.slice(1).map(Number);
  return octets.every((octet) => octet <= 255) ? octets : null;
}

function isNonPublicIPv4([a, b, c]: number[]): boolean {
  return (
    a === 0 || // "this" network
    a === 10 || // private
    a === 127 || // loopback
    (a === 169 && b === 254) || // link-local, includes 169.254.169.254 metadata
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 168) || // private
    (a === 192 && b === 0 && c === 0) || // IETF protocol assignments
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    a >= 224 // multicast, reserved, broadcast
  );
}

function isNonPublicIPv6(host: string): boolean {
  // IPv4-mapped (::ffff:a.b.c.d); WHATWG URL normalizes it to hex groups.
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host);
  if (mapped) {
    const hi = parseInt(mapped[1], 16);
    const lo = parseInt(mapped[2], 16);
    return isNonPublicIPv4([hi >> 8, hi & 0xff, lo >> 8, lo & 0xff]);
  }
  // Only global unicast (2000::/3) is considered public. Everything else
  // (loopback, unspecified, ULA fc00::/7, link-local fe80::/10, multicast,
  // NAT64, 6to4 and IPv4-compatible forms) is denied.
  const groups = host.split(":");
  const firstGroup = groups[0];
  if (!/^[23][0-9a-f]{0,3}$/.test(firstGroup) || firstGroup === "2002") return true;
  // Special-purpose blocks inside 2000::/3: 2001::/23 (Teredo, benchmarking, ORCHID)
  // and 2001:db8::/32 (documentation).
  if (firstGroup === "2001") {
    const second = parseInt(groups[1] || "0", 16);
    if (groups[1] === "db8" || second < 0x200) return true;
  }
  return false;
}

/** True for hosts that must never be reachable from agent navigation, regardless of the allow-list. */
export function isNonPublicHost(rawHost: string): boolean {
  const host = normalizeHost(rawHost);
  if (host.length === 0) return true;
  if (host.includes(":")) return isNonPublicIPv6(host);
  const ipv4 = parseIPv4(host);
  if (ipv4) return isNonPublicIPv4(ipv4);
  if (!host.includes(".")) return true; // single-label names resolve on the local network
  if (host === "localhost") return true;
  return SINGLE_LABEL_OR_LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/**
 * Accepts only absolute http(s) URLs whose host is in the policy allow-list and
 * is not loopback, private, link-local or otherwise non-public. URLs carrying
 * credentials are rejected. The default policy allows no host at all.
 */
export function assertAllowedUrl(url: string, policy: UrlPolicy = {}): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new DisallowedUrlError(url);
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) throw new DisallowedUrlError(url);
  if (parsed.username !== "" || parsed.password !== "") throw new DisallowedUrlError(url);

  const host = normalizeHost(parsed.hostname);
  if (isNonPublicHost(host)) throw new DisallowedUrlError(url);

  const allowed = (policy.allowedHosts ?? []).map(normalizeHost);
  const permitted = allowed.some((entry) => host === entry || host.endsWith(`.${entry}`));
  if (!permitted) throw new DisallowedUrlError(url);
  return parsed;
}

const ENGINE_PREFIX = /^\s*[a-z][a-z0-9-]*\s*=/i;
/** Engine tokens that appear after a combinator or whitespace, e.g. `div text=x`. */
const EMBEDDED_ENGINE = /(^|[\s>+~,])(text|xpath|role|css|id|nth|visible|data-testid|internal)\s*=/i;
/** Playwright-only pseudo-classes. Standard CSS pseudo-classes are not listed. */
const PLAYWRIGHT_PSEUDO =
  /:(text|text-is|text-matches|has-text|right-of|left-of|above|below|near|visible|nth-match|light|role|internal:[a-z-]+)(\(|\b)/i;
const MAX_SELECTOR_LENGTH = 500;
/**
 * A complete attribute selector: `[name]`, `[name=value]`, or `[name^='value']`,
 * with a quoted value that may contain brackets, parentheses or `=`.
 */
const ATTRIBUTE_SELECTOR =
  /\[\s*[-\w]+\s*(?:[~|^$*]?=\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[-\w]+)\s*[iIsS]?\s*)?\]/g;

/**
 * Accepts plain CSS selectors only. Rejects Playwright engine prefixes
 * (`text=`, `xpath=`, `role=`, `css=`, `internal:`), quoted text selectors,
 * XPath (`/`, `//`), chained selectors (`>>`) and Playwright-only
 * pseudo-classes (`:text()`, `:has-text()`, `:right-of()`, `:visible`, ...).
 *
 * This is a denylist over Playwright's extensions. A CSS selector that uses a
 * Playwright extension not listed here would pass; keep the list in step with
 * the Playwright release in use.
 */
export function assertCssSelector(selector: string): string {
  const trimmed = selector.trim();
  if (trimmed.length === 0) throw new InvalidSelectorError(selector, "empty");
  if (trimmed.length > MAX_SELECTOR_LENGTH) throw new InvalidSelectorError(selector, "too long");
  if (trimmed.startsWith("/") || trimmed.startsWith("..")) throw new InvalidSelectorError(selector, "xpath");
  if (/^['"`]/.test(trimmed)) throw new InvalidSelectorError(selector, "quoted text selector");
  if (/internal:/i.test(trimmed)) throw new InvalidSelectorError(selector, "internal engine");
  if (trimmed.includes(">>")) throw new InvalidSelectorError(selector, "chained selector");
  if (ENGINE_PREFIX.test(trimmed) || EMBEDDED_ENGINE.test(trimmed)) {
    throw new InvalidSelectorError(selector, "engine prefix");
  }
  if (PLAYWRIGHT_PSEUDO.test(trimmed)) throw new InvalidSelectorError(selector, "playwright pseudo-class");
  // Conservative grammar: "=" is allowed only inside attribute selectors ([name='x']).
  // Any "=" elsewhere, including inside :has(), :is(), :not() or :has-text(), is an engine token.
  const withoutAttributes = trimmed.replace(ATTRIBUTE_SELECTOR, "");
  if (/[[\]=]/.test(withoutAttributes)) {
    throw new InvalidSelectorError(selector, "engine or comparison outside attribute");
  }
  return trimmed;
}
