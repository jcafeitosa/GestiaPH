import { existsSync } from "node:fs";
import { chromium } from "playwright";
import {
  assertAllowedUrl,
  assertCssSelector,
  BrowserLimitError,
  type BrowserPort,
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

export interface DriverPage {
  url(): string;
  title(): Promise<string>;
  goto(url: string, options: { timeout: number }): Promise<unknown>;
  locator(selector: string): DriverLocator;
  screenshot(options: { type: "png" }): Promise<Uint8Array | Buffer>;
}

export interface DriverContext {
  newPage(): Promise<DriverPage>;
  route(pattern: string, handler: (route: DriverRoute) => Promise<void>): Promise<void>;
  close(): Promise<void>;
}

export interface DriverBrowser {
  newContext(options: { acceptDownloads: boolean }): Promise<DriverContext>;
  close(): Promise<void>;
}

export interface LaunchOptions {
  readonly headless: boolean;
  readonly executablePath?: string;
  readonly args: readonly string[];
}

export type BrowserLauncher = (options: LaunchOptions) => Promise<DriverBrowser>;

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
  /** Adds `--no-sandbox`. Only set from an explicit configuration flag, never inferred. */
  readonly noSandbox?: boolean;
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
export function browserPortOptionsFromEnv(env: Readonly<Record<string, string | undefined>>): PlaywrightBrowserOptions {
  const flag = env.BROWSER_NO_SANDBOX;
  return {
    policy: { allowedHosts: parseAllowedHosts(env.BROWSER_ALLOWED_HOSTS) },
    noSandbox: flag === "1" || flag === "true",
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
 * subresources and page-initiated navigations (links, scripts, window.open),
 * goes through a context-wide route that aborts disallowed URLs. The URL of each
 * navigation is also checked before `goto` and after it returns.
 */
export class PlaywrightBrowserPort implements BrowserPort {
  private browser: DriverBrowser | null = null;
  private readonly tabs = new Map<TabId, TabRecord>();
  private readonly limits: BrowserLimits;
  private readonly policy: UrlPolicy;
  private pendingTabs = 0;
  private nextId = 1;
  private closed = false;
  private launching: Promise<DriverBrowser> | null = null;

  constructor(private readonly options: PlaywrightBrowserOptions = {}) {
    this.limits = { ...DEFAULT_BROWSER_LIMITS, ...options.limits };
    this.policy = options.policy ?? {};
  }

  async openTab(url?: string): Promise<TabId> {
    this.assertOpen();
    if (url !== undefined) assertAllowedUrl(url, this.policy);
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
    const context = await browser.newContext({ acceptDownloads: false });
    try {
      await context.route("**/*", (route) => this.guardRequest(route));
      const page = await context.newPage();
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
      await record.page.goto(url, { timeout: this.limits.navigationTimeoutMs });
      assertAllowedUrl(record.page.url(), this.policy);
    } catch (error) {
      await this.closeTab(tabId);
      throw error;
    }
  }

  /** Route handler applied to every request in a tab's context. */
  private async guardRequest(route: DriverRoute): Promise<void> {
    let allowed = true;
    try {
      assertAllowedUrl(route.request().url(), this.policy);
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

    if (this.options.executablePath === null) return launcher({ headless, args });
    if (this.options.executablePath !== undefined) {
      return launcher({ headless, args, executablePath: this.options.executablePath });
    }
    if (fileExists(PREINSTALLED_CHROMIUM_PATH)) {
      return launcher({ headless, args, executablePath: PREINSTALLED_CHROMIUM_PATH });
    }
    return launcher({ headless, args });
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
