import { existsSync } from "node:fs";
import { lookup } from "node:dns/promises";
import { chromium } from "playwright";
import {
  assertAllowedUrl,
  assertCssSelector,
  BrowserLimitError,
  type BrowserPort,
  isNonPublicHost,
  normalizeHost,
  type PageSnapshot,
  parseAllowedHosts,
  type TabId,
  UnknownTabError,
  type UrlPolicy,
} from "./port";

/** Chromium binary preinstalled in the execution environment, when present. */
export const PREINSTALLED_CHROMIUM_PATH = "/opt/pw-browsers/chromium";

/** Upper bound for visible text returned to the agent, to keep snapshots bounded. */
export const MAX_SNAPSHOT_TEXT_CHARS = 20_000;

export const DEFAULT_BROWSER_LIMITS = {
  maxTabs: 4,
  navigationTimeoutMs: 30_000,
  maxNavigationsPerTab: 20,
} as const;

export interface BrowserLimits {
  /** Maximum number of tabs open at the same time. */
  readonly maxTabs: number;
  /** Timeout passed to every `goto`, in milliseconds. */
  readonly navigationTimeoutMs: number;
  /** Maximum navigations (including the initial one of `openTab(url)`) per tab. */
  readonly maxNavigationsPerTab: number;
}

/*
 * Minimal structural view of the Playwright objects the adapter uses. The
 * default launcher is Playwright's Chromium; tests inject a fake driver with
 * the same shape, so the adapter's own logic runs without a real browser.
 */
export interface DriverRoute {
  request(): { url(): string };
  abort(errorCode?: string): Promise<void>;
  continue(): Promise<void>;
}

export interface DriverLocator {
  first(): {
    click(): Promise<void>;
    pressSequentially(text: string): Promise<void>;
  };
  innerText(options: { timeout: number }): Promise<string>;
}

export interface DriverResponse {
  serverAddr(): Promise<{ ipAddress: string; port: number } | null>;
}

export interface DriverWebSocket {
  url(): string;
  close(options?: { code?: number; reason?: string }): Promise<void>;
  connectToServer(): unknown;
}

export interface DriverPage {
  close(): Promise<void>;
  url(): string;
  title(): Promise<string>;
  goto(url: string, options: { timeout: number }): Promise<DriverResponse | null>;
  locator(selector: string): DriverLocator;
  screenshot(options: { type: "png" }): Promise<Uint8Array | Buffer>;
}

export interface DriverContext {
  newPage(): Promise<DriverPage>;
  route(pattern: string, handler: (route: DriverRoute) => Promise<void>): Promise<void>;
  routeWebSocket(pattern: string, handler: (ws: DriverWebSocket) => Promise<void>): Promise<void>;
  on(event: "page", listener: (page: DriverPage) => void): void;
  close(): Promise<void>;
}

export interface DriverBrowser {
  newContext(options: { acceptDownloads: boolean; serviceWorkers: "block" }): Promise<DriverContext>;
  close(): Promise<void>;
}

export interface LaunchOptions {
  readonly headless: boolean;
  readonly executablePath?: string;
  readonly args: readonly string[];
  readonly proxy?: { readonly server: string };
}

/** Validated egress proxy: `server` is passed to Chromium, `host` is used to check the connected address. */
export interface ProxySettings {
  readonly server: string;
  readonly host: string;
}

/**
 * Parses the egress proxy URL, such as `http://browser-egress:3128`. Only
 * http(s) with an explicit port and no credentials, path, query or fragment is
 * accepted. Anything else throws. Unset or blank input yields no proxy.
 */
export function parseProxyServer(raw: string | undefined): ProxySettings | undefined {
  if (raw === undefined || raw.trim() === "") return undefined;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("BROWSER_PROXY_SERVER is not a valid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("BROWSER_PROXY_SERVER must use http or https");
  }
  if (url.username !== "" || url.password !== "") throw new Error("BROWSER_PROXY_SERVER must not carry credentials");
  if (url.hostname === "") throw new Error("BROWSER_PROXY_SERVER must have a host");
  if (url.port === "") throw new Error("BROWSER_PROXY_SERVER must have an explicit port");
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
    throw new Error("BROWSER_PROXY_SERVER must not have a path, query or fragment");
  }
  return { server: `${url.protocol}//${url.host}`, host: normalizeHost(url.hostname) };
}

export type BrowserLauncher = (options: LaunchOptions) => Promise<DriverBrowser>;

/** Resolves a hostname to its IP addresses. Injected so tests never touch the network. */
export type HostResolver = (host: string) => Promise<readonly string[]>;

export const systemHostResolver: HostResolver = async (host) =>
  (await lookup(host, { all: true, verbatim: true })).map((entry) => entry.address);

/** Thrown when a host resolves to a denied address, to several addresses, or to none. */
export class DisallowedAddressError extends Error {
  constructor(
    readonly host: string,
    reason: string,
  ) {
    super(`Host not allowed for browser navigation (${reason}): ${host}`);
    this.name = "DisallowedAddressError";
  }
}

export type EnvironmentState = "production" | "non-production" | "unknown";

const PRODUCTION_NAMES = new Set(["production", "prod"]);

/**
 * Classifies the deployment from `NODE_ENV` and `APP_ENV`, trimmed and compared
 * case-insensitively. `production` and `prod` are production. A value set to
 * anything else is non-production. When neither variable is set, the state is unknown.
 */
export function classifyEnvironment(env: Readonly<Record<string, string | undefined>>): EnvironmentState {
  const values = [env.NODE_ENV, env.APP_ENV]
    .map((value) => value?.trim().toLowerCase() ?? "")
    .filter((value) => value.length > 0);
  if (values.some((value) => PRODUCTION_NAMES.has(value))) return "production";
  return values.length === 0 ? "unknown" : "non-production";
}

/**
 * Refuses `--no-sandbox` in production, and when the environment is unknown
 * unless `BROWSER_ENV_OVERRIDE` is set to a non-empty value. An empty environment
 * object is unknown, so it does not disable the check.
 */
export function assertNoSandboxAllowed(env: Readonly<Record<string, string | undefined>>): void {
  const state = classifyEnvironment(env);
  if (state === "production") {
    throw new Error("BROWSER_NO_SANDBOX is refused when the environment is production");
  }
  if (state === "unknown" && (env.BROWSER_ENV_OVERRIDE ?? "").trim() === "") {
    throw new Error(
      "BROWSER_NO_SANDBOX is refused when NODE_ENV and APP_ENV are unset; set one of them or BROWSER_ENV_OVERRIDE",
    );
  }
}

/** Default launcher: Playwright's Chromium. The cast is the single structural bridge to the real types. */
const defaultLauncher: BrowserLauncher = async (options) =>
  (await chromium.launch({ ...options, args: [...options.args] })) as unknown as DriverBrowser;

export interface PlaywrightBrowserOptions {
  /** Overrides the preinstalled Chromium path. Pass `null` to use Playwright's bundled browser. */
  readonly executablePath?: string | null;
  readonly headless?: boolean;
  /** Network policy. Defaults to an empty allow-list, which denies every host. */
  readonly policy?: UrlPolicy;
  readonly limits?: Partial<BrowserLimits>;
  /**
   * Adds `--no-sandbox`. Only set from an explicit configuration flag, never inferred.
   * Refused when `env` marks a production deployment.
   */
  readonly noSandbox?: boolean;
  /**
   * Egress proxy URL (`BROWSER_PROXY_SERVER`). Unset means no proxy. Invalid values
   * make the constructor throw.
   */
  readonly proxyServer?: string;
  /** Environment used for the production guard. Defaults to `process.env`. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** DNS resolver used to validate host addresses. Defaults to the system resolver. */
  readonly hostResolver?: HostResolver;
  /** Injected for tests. Defaults to Playwright's Chromium launcher. */
  readonly launcher?: BrowserLauncher;
  /** Injected for tests. Defaults to a filesystem check. */
  readonly fileExists?: (path: string) => boolean;
}

/**
 * Reads the browser adapter configuration from environment variables:
 * `BROWSER_ALLOWED_HOSTS` (comma-separated, empty by default) and
 * `BROWSER_NO_SANDBOX` (`1` or `true` to pass `--no-sandbox`).
 */
export function browserPortOptionsFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
): PlaywrightBrowserOptions {
  const flag = env.BROWSER_NO_SANDBOX;
  return {
    policy: { allowedHosts: parseAllowedHosts(env.BROWSER_ALLOWED_HOSTS) },
    noSandbox: flag === "1" || flag === "true",
    proxyServer: env.BROWSER_PROXY_SERVER,
    env,
  };
}

interface TabRecord {
  readonly context: DriverContext;
  readonly page: DriverPage;
  navigations: number;
}

/**
 * BrowserPort backed by Playwright's Chromium driver. The browser is launched
 * lazily on the first `openTab`. Each tab gets its own context, which is closed
 * with the tab.
 *
 * Navigation guard: every request made by a page, including redirect hops,
 * subresources and page-initiated navigations (links, scripts), goes through a
 * context-wide route that aborts disallowed URLs. The URL of each navigation is
 * also checked before `goto` and after it returns.
 *
 * Coverage limits of context.route (Playwright 1.66 docs):
 * - It does not intercept requests made by service workers. Service workers are
 *   blocked with `serviceWorkers: "block"` on every context.
 * - It does not cover WebSockets. They are routed with `routeWebSocket`, which
 *   applies only to sockets created after the call. Each tab has a new context,
 *   so no socket exists before the route is registered.
 * - Popups are closed on creation, so they do not add tabs.
 */
export class PlaywrightBrowserPort implements BrowserPort {
  private browser: DriverBrowser | null = null;
  private readonly tabs = new Map<TabId, TabRecord>();
  private readonly limits: BrowserLimits;
  private readonly policy: UrlPolicy;
  private readonly resolver: HostResolver;
  private readonly proxy: ProxySettings | undefined;
  private pendingTabs = 0;
  private nextId = 1;
  private closed = false;
  private launching: Promise<DriverBrowser> | null = null;

  constructor(private readonly options: PlaywrightBrowserOptions = {}) {
    this.limits = { ...DEFAULT_BROWSER_LIMITS, ...options.limits };
    this.policy = options.policy ?? {};
    this.resolver = options.hostResolver ?? systemHostResolver;
    this.proxy = parseProxyServer(options.proxyServer);
    if (options.noSandbox) assertNoSandboxAllowed(options.env ?? process.env);
  }

  async openTab(url?: string): Promise<TabId> {
    this.assertOpen();
    if (url !== undefined) {
      assertAllowedUrl(url, this.policy);
      await this.assertResolvable(url);
    }
    if (this.tabs.size + this.pendingTabs >= this.limits.maxTabs) {
      throw new BrowserLimitError(`Tab limit reached: ${this.limits.maxTabs} open tabs`);
    }
    this.pendingTabs += 1;
    let tabId: TabId;
    try {
      tabId = await this.createTab();
    } finally {
      this.pendingTabs -= 1;
    }

    if (url !== undefined) await this.navigateTab(tabId, url);
    return tabId;
  }

  async navigate(tabId: TabId, url: string): Promise<void> {
    this.assertOpen();
    this.requireTab(tabId);
    assertAllowedUrl(url, this.policy);
    await this.assertResolvable(url);
    await this.navigateTab(tabId, url);
  }

  async readPage(tabId: TabId): Promise<PageSnapshot> {
    const { page } = this.requireTab(tabId);
    const [title, rawText] = await Promise.all([
      page.title(),
      page.locator("body").innerText({ timeout: 5_000 }).catch(() => ""),
    ]);
    return {
      tabId,
      url: page.url(),
      title,
      text: rawText.slice(0, MAX_SNAPSHOT_TEXT_CHARS),
    };
  }

  async click(tabId: TabId, selector: string): Promise<void> {
    const { page } = this.requireTab(tabId);
    await page.locator(assertCssSelector(selector)).first().click();
  }

  async type(tabId: TabId, selector: string, text: string): Promise<void> {
    const { page } = this.requireTab(tabId);
    await page.locator(assertCssSelector(selector)).first().pressSequentially(text);
  }

  async screenshot(tabId: TabId): Promise<Uint8Array> {
    const { page } = this.requireTab(tabId);
    return new Uint8Array(await page.screenshot({ type: "png" }));
  }

  async closeTab(tabId: TabId): Promise<void> {
    const record = this.tabs.get(tabId);
    if (!record) return;
    this.tabs.delete(tabId);
    await record.context.close();
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    const records = [...this.tabs.values()];
    this.tabs.clear();
    await Promise.all(records.map((record) => record.context.close().catch(() => undefined)));
    const browser = this.browser ?? (this.launching ? await this.launching.catch(() => null) : null);
    this.browser = null;
    if (browser) await browser.close();
  }

  /** Creates a context with the guard and downloads disabled, then a page in it. Closes the context on failure. */
  private async createTab(): Promise<TabId> {
    const browser = await this.ensureBrowser();
    // Service workers are blocked because context.route does not intercept their requests.
    const context = await browser.newContext({ acceptDownloads: false, serviceWorkers: "block" });
    try {
      await context.route("**/*", (route) => this.guardRequest(route));
      // Covers only sockets created after this call; the context is new, so none exist yet.
      await context.routeWebSocket("**/*", (ws) => this.guardWebSocket(ws));
      const page = await context.newPage();
      // Popups are closed on creation, so they never add tabs beyond maxTabs.
      context.on("page", (popup) => {
        if (popup !== page) void popup.close().catch(() => undefined);
      });
      const tabId = `tab-${this.nextId++}`;
      this.tabs.set(tabId, { context, page, navigations: 0 });
      return tabId;
    } catch (error) {
      await context.close().catch(() => undefined);
      throw error;
    }
  }

  /** Navigates a tab that already exists. A failed navigation closes the tab and its context. */
  private async navigateTab(tabId: TabId, url: string): Promise<void> {
    const record = this.requireTab(tabId);
    if (record.navigations >= this.limits.maxNavigationsPerTab) {
      throw new BrowserLimitError(`Navigation limit reached for ${tabId}: ${this.limits.maxNavigationsPerTab}`);
    }
    record.navigations += 1;
    try {
      const response = await record.page.goto(url, { timeout: this.limits.navigationTimeoutMs });
      assertAllowedUrl(record.page.url(), this.policy);
      await this.assertConnectedAddress(response);
    } catch (error) {
      await this.closeTab(tabId);
      throw error;
    }
  }

  /**
   * Resolves the host of a URL and fails closed unless it has at least one
   * address and every address is public. IP literals were already checked by
   * `assertAllowedUrl`. Resolver errors propagate and deny the navigation.
   *
   * Limit: Playwright 1.66 offers no per-request DNS pinning, and Chromium's
   * host-resolver rules are fixed per browser launch. Chromium resolves the host
   * again when it connects, so a rebinding between this lookup and that
   * connection is caught only by `assertConnectedAddress` on the main document.
   */
  private async assertResolvable(url: string): Promise<void> {
    const host = normalizeHost(new URL(url).hostname);
    if (host.includes(":") || /^[0-9.]+$/.test(host)) return;
    const addresses = await this.resolveAddresses(host);
    if (addresses.length === 0) throw new DisallowedAddressError(host, "no address");
    for (const address of addresses) {
      if (isNonPublicHost(address)) throw new DisallowedAddressError(host, `non-public address ${address}`);
    }
  }

  /** Verifies the server address Chromium actually connected to. Fails closed when it is unknown. */
  private async assertConnectedAddress(response: DriverResponse | null): Promise<void> {
    if (response === null) return; // no network response, e.g. same-document navigation
    const server = await response.serverAddr();
    if (server === null) throw new DisallowedAddressError("(unknown)", "connected address not reported");
    if (this.proxy) {
      // With an egress proxy, Chromium connects to the proxy, not the target. The
      // check then requires the proxy's own address; the target host was checked by DNS.
      const proxyAddresses = await this.resolveAddresses(this.proxy.host);
      if (!proxyAddresses.includes(server.ipAddress)) {
        throw new DisallowedAddressError("(proxy)", `connection not made through the proxy: ${server.ipAddress}`);
      }
      return;
    }
    if (isNonPublicHost(server.ipAddress)) {
      throw new DisallowedAddressError("(connected)", `non-public address ${server.ipAddress}`);
    }
  }

  /** Addresses of a host; IP literals are returned as they are. */
  private async resolveAddresses(host: string): Promise<readonly string[]> {
    if (host.includes(":") || /^[0-9.]+$/.test(host)) return [host];
    return this.resolver(host);
  }

  /**
   * Routes a WebSocket opened by a page. A socket is connected to the server
   * only when its URL passes the same checks as a navigation; otherwise it is
   * closed. Limit: the connected-address check (Response.serverAddr) covers the
   * main document only, so a WebSocket is checked by its host lookup alone.
   */
  private async guardWebSocket(ws: DriverWebSocket): Promise<void> {
    let allowed = true;
    try {
      const httpUrl = ws.url().replace(/^ws:/i, "http:").replace(/^wss:/i, "https:");
      assertAllowedUrl(httpUrl, this.policy);
      await this.assertResolvable(httpUrl);
    } catch {
      allowed = false;
    }
    if (allowed) {
      ws.connectToServer();
    } else {
      await ws.close({ code: 1008, reason: "blocked by browser policy" });
    }
  }

  /** Route handler applied to every request in a tab's context. */
  private async guardRequest(route: DriverRoute): Promise<void> {
    let allowed = true;
    try {
      const url = route.request().url();
      assertAllowedUrl(url, this.policy);
      await this.assertResolvable(url);
    } catch {
      allowed = false;
    }
    if (allowed) {
      await route.continue();
    } else {
      await route.abort("blockedbyclient");
    }
  }

  private async ensureBrowser(): Promise<DriverBrowser> {
    if (this.browser) return this.browser;
    if (!this.launching) {
      this.launching = this.launch().then(
        (browser) => {
          this.browser = browser;
          return browser;
        },
        (error: unknown) => {
          this.launching = null;
          throw error;
        },
      );
    }
    return this.launching;
  }

  private launch(): Promise<DriverBrowser> {
    const launcher = this.options.launcher ?? defaultLauncher;
    const fileExists = this.options.fileExists ?? existsSync;
    const args = this.options.noSandbox ? ["--no-sandbox"] : [];
    const headless = this.options.headless ?? true;
    const proxy = this.proxy ? { proxy: { server: this.proxy.server } } : {};

    if (this.options.executablePath === null) return launcher({ headless, args, ...proxy });
    if (this.options.executablePath !== undefined) {
      return launcher({ headless, args, executablePath: this.options.executablePath, ...proxy });
    }
    if (fileExists(PREINSTALLED_CHROMIUM_PATH)) {
      return launcher({ headless, args, executablePath: PREINSTALLED_CHROMIUM_PATH, ...proxy });
    }
    return launcher({ headless, args, ...proxy });
  }

  private requireTab(tabId: TabId): TabRecord {
    this.assertOpen();
    const record = this.tabs.get(tabId);
    if (!record) throw new UnknownTabError(tabId);
    return record;
  }

  private assertOpen(): void {
    if (this.closed) throw new Error("PlaywrightBrowserPort is closed");
  }
}
