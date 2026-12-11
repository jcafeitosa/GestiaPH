import { describe, expect, test } from "bun:test";
import {
  browserPortOptionsFromEnv,
  type BrowserLauncher,
  type DriverBrowser,
  type DriverContext,
  type DriverLocator,
  type DriverPage,
  type DriverRoute,
  type LaunchOptions,
  PREINSTALLED_CHROMIUM_PATH,
  PlaywrightBrowserOptions,
  PlaywrightBrowserPort,
} from "./playwright-browser";
import {
  BrowserLimitError,
  DisallowedUrlError,
  InvalidSelectorError,
  parseAllowedHosts,
  UnknownTabError,
} from "./port";

type RouteHandler = (route: DriverRoute) => Promise<void>;

/**
 * Fake network behind the fake driver. `redirects` maps a URL to the URL it
 * redirects to; `failingUrls` makes the network refuse a URL.
 */
class FakeNetwork {
  readonly redirects = new Map<string, string>();
  readonly failingUrls = new Set<string>();
}

class FakeLocator implements DriverLocator {
  readonly clicks: string[] = [];
  readonly typed: Array<[string, string]> = [];
  readonly selectors: string[] = [];

  constructor(private readonly selector: string) {}

  first() {
    return {
      click: async () => {
        this.clicks.push(this.selector);
      },
      pressSequentially: async (text: string) => {
        this.typed.push([this.selector, text]);
      },
    };
  }

  async innerText(): Promise<string> {
    return `Body of ${this.selector}`;
  }
}

class FakePage implements DriverPage {
  private currentUrl = "about:blank";
  readonly locators: FakeLocator[] = [];

  constructor(private readonly context: FakeContext) {}

  url(): string {
    return this.currentUrl;
  }

  async title(): Promise<string> {
    return `Title of ${this.currentUrl}`;
  }

  async goto(url: string, options: { timeout: number }): Promise<unknown> {
    this.context.driver.gotoTimeouts.push(options.timeout);
    this.context.driver.gotoCalls.push(url);
    if (this.context.driver.failGoto) throw new Error("net::ERR_CONNECTION_REFUSED");
    const result = await this.context.request(url);
    if (result.aborted) throw new Error("net::ERR_BLOCKED_BY_CLIENT");
    this.currentUrl = result.finalUrl;
    return null;
  }

  /** Simulates a page-initiated navigation (link, script, window.open). Resolves true when it was aborted. */
  async simulateNavigation(url: string): Promise<boolean> {
    const result = await this.context.request(url);
    if (!result.aborted) this.currentUrl = result.finalUrl;
    return result.aborted;
  }

  locator(selector: string): DriverLocator {
    const locator = new FakeLocator(selector);
    this.locators.push(locator);
    return locator;
  }

  async screenshot(): Promise<Uint8Array> {
    return new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
  }
}

class FakeContext implements DriverContext {
  closed = false;
  readonly routes: Array<{ pattern: string; handler: RouteHandler }> = [];
  readonly pages: FakePage[] = [];

  constructor(readonly driver: FakeDriver) {}

  async newPage(): Promise<DriverPage> {
    const page = new FakePage(this);
    this.pages.push(page);
    return page;
  }

  async route(pattern: string, handler: RouteHandler): Promise<void> {
    this.routes.push({ pattern, handler });
  }

  async close(): Promise<void> {
    this.closed = true;
  }

  /**
   * Issues a request from a page in this context and follows redirects. Every
   * hop goes through the registered routes, as Playwright routes each request.
   */
  async request(url: string): Promise<{ aborted: boolean; finalUrl: string; hops: string[] }> {
    const hops: string[] = [];
    let current = url;
    for (let i = 0; i < 5; i++) {
      hops.push(current);
      this.driver.requestedUrls.push(current);
      if (await this.isAborted(current)) return { aborted: true, finalUrl: current, hops };
      if (this.driver.network.failingUrls.has(current)) throw new Error("net::ERR_NAME_NOT_RESOLVED");
      const next = this.driver.network.redirects.get(current);
      if (next === undefined) return { aborted: false, finalUrl: current, hops };
      current = next;
    }
    throw new Error("too many redirects");
  }

  private async isAborted(url: string): Promise<boolean> {
    for (const route of this.routes) {
      if (route.pattern !== "**/*") continue;
      let aborted = false;
      await route.handler({
        request: () => ({ url: () => url }),
        abort: async () => {
          aborted = true;
        },
        continue: async () => undefined,
      });
      if (aborted) return true;
    }
    return false;
  }
}

class FakeBrowser implements DriverBrowser {
  closed = false;
  readonly contextOptions: Array<{ acceptDownloads: boolean }> = [];

  constructor(private readonly driver: FakeDriver) {}

  async newContext(options: { acceptDownloads: boolean }): Promise<DriverContext> {
    this.contextOptions.push(options);
    const context = new FakeContext(this.driver);
    this.driver.contexts.push(context);
    return context;
  }

  async close(): Promise<void> {
    this.closed = true;
  }
}

class FakeDriver {
  readonly network = new FakeNetwork();
  readonly launches: LaunchOptions[] = [];
  readonly browsers: FakeBrowser[] = [];
  readonly contexts: FakeContext[] = [];
  readonly gotoTimeouts: number[] = [];
  readonly gotoCalls: string[] = [];
  readonly requestedUrls: string[] = [];
  failGoto = false;

  readonly launcher: BrowserLauncher = async (options) => {
    this.launches.push(options);
    const browser = new FakeBrowser(this);
    this.browsers.push(browser);
    return browser;
  };
}

const EXAMPLE_POLICY = { allowedHosts: ["example.com"] };

function makePort(driver: FakeDriver, overrides: Partial<PlaywrightBrowserOptions> = {}): PlaywrightBrowserPort {
  return new PlaywrightBrowserPort({
    launcher: driver.launcher,
    fileExists: () => false,
    policy: EXAMPLE_POLICY,
    ...overrides,
  });
}

/** All locators the adapter created on the first tab's page, in call order. */
function locatorsOfFirstPage(driver: FakeDriver): FakeLocator[] {
  return driver.contexts[0].pages[0].locators;
}

describe("PlaywrightBrowserPort: URL policy", () => {
  test("denies every host with the default empty allow-list and launches nothing", async () => {
    const driver = new FakeDriver();
    const port = new PlaywrightBrowserPort({ launcher: driver.launcher, fileExists: () => false });

    await expect(port.openTab("https://example.com")).rejects.toBeInstanceOf(DisallowedUrlError);
    expect(driver.launches).toHaveLength(0);
  });

  test.each([
    "http://localhost:3000/",
    "http://app.localhost/",
    "http://127.0.0.1:8080/",
    "http://10.0.0.5/",
    "http://172.16.4.1/",
    "http://192.168.1.10/",
    "http://169.254.169.254/latest/meta-data/",
    "http://100.64.0.1/",
    "http://0.0.0.0/",
    "http://[::1]/",
    "http://[fe80::1]/",
    "http://[fd00::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:169.254.169.254]/",
    "http://intranet/",
    "http://printer.local/",
    "http://metadata.google.internal/",
  ])("denies %s even when its name is allow-listed", async (url) => {
    const driver = new FakeDriver();
    const port = makePort(driver, { policy: { allowedHosts: ["example.com", "localhost", "127.0.0.1", "intranet", "metadata.google.internal", "printer.local"] } });

    await expect(port.openTab(url)).rejects.toBeInstanceOf(DisallowedUrlError);
    expect(driver.launches).toHaveLength(0);
  });

  test("allows subdomains of an allow-listed host and nothing else", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver);

    const tabId = await port.openTab("https://app.example.com/home");
    expect((await port.readPage(tabId)).url).toBe("https://app.example.com/home");
    await expect(port.openTab("https://example.com.evil.net/")).rejects.toBeInstanceOf(DisallowedUrlError);
    await expect(port.openTab("https://notexample.com/")).rejects.toBeInstanceOf(DisallowedUrlError);
  });

  test("rejects non-http schemes and URLs carrying credentials", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver);

    for (const url of ["file:///etc/passwd", "javascript:alert(1)", "data:text/html,x", "https://u:p@example.com/"]) {
      await expect(port.openTab(url)).rejects.toBeInstanceOf(DisallowedUrlError);
    }
    expect(driver.launches).toHaveLength(0);
  });

  test("a redirect from an allowed host to the metadata address is blocked and the tab is closed", async () => {
    const driver = new FakeDriver();
    driver.network.redirects.set("https://example.com/go", "http://169.254.169.254/latest/meta-data/");
    const port = makePort(driver);

    await expect(port.openTab("https://example.com/go")).rejects.toThrow("ERR_BLOCKED_BY_CLIENT");
    expect(driver.requestedUrls).toContain("http://169.254.169.254/latest/meta-data/");
    expect(driver.contexts[0].closed).toBe(true);
  });

  test("an allowed redirect within the allow-list is followed", async () => {
    const driver = new FakeDriver();
    driver.network.redirects.set("https://example.com/a", "https://example.com/b");
    const port = makePort(driver);

    const tabId = await port.openTab("https://example.com/a");
    expect((await port.readPage(tabId)).url).toBe("https://example.com/b");
  });

  test("page-initiated navigations to private addresses are aborted and the page stays put", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    const tabId = await port.openTab("https://example.com/");
    const page = driver.contexts[0].pages[0];

    expect(await page.simulateNavigation("http://127.0.0.1:8080/admin")).toBe(true);
    expect(await page.simulateNavigation("https://evil.net/")).toBe(true);
    expect(await page.simulateNavigation("https://example.com/next")).toBe(false);
    expect((await port.readPage(tabId)).url).toBe("https://example.com/next");
  });

  test("navigate that fails on a guarded hop closes the tab and its context", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    const tabId = await port.openTab("https://example.com/");
    driver.network.redirects.set("https://example.com/x", "http://10.0.0.1/");

    await expect(port.navigate(tabId, "https://example.com/x")).rejects.toThrow("ERR_BLOCKED_BY_CLIENT");
    expect(driver.contexts[0].closed).toBe(true);
    await expect(port.readPage(tabId)).rejects.toBeInstanceOf(UnknownTabError);
  });
});

describe("PlaywrightBrowserPort: resource limits", () => {
  test("refuses a tab beyond maxTabs and frees the slot on closeTab", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { limits: { maxTabs: 2 } });

    const first = await port.openTab();
    await port.openTab();
    await expect(port.openTab()).rejects.toBeInstanceOf(BrowserLimitError);

    await port.closeTab(first);
    await expect(port.openTab()).resolves.toBeString();
  });

  test("concurrent openTab calls cannot exceed maxTabs", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { limits: { maxTabs: 1 } });

    const results = await Promise.allSettled([port.openTab(), port.openTab()]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected");
    expect(rejected?.status === "rejected" && rejected.reason).toBeInstanceOf(BrowserLimitError);
  });

  test("passes the configured navigation timeout to every goto", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { limits: { navigationTimeoutMs: 1234 } });
    const tabId = await port.openTab("https://example.com/");
    await port.navigate(tabId, "https://example.com/two");

    expect(driver.gotoTimeouts).toEqual([1234, 1234]);
  });

  test("refuses navigations beyond maxNavigationsPerTab", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { limits: { maxNavigationsPerTab: 2 } });
    const tabId = await port.openTab("https://example.com/1");
    await port.navigate(tabId, "https://example.com/2");

    await expect(port.navigate(tabId, "https://example.com/3")).rejects.toBeInstanceOf(BrowserLimitError);
    expect(driver.gotoCalls).toEqual(["https://example.com/1", "https://example.com/2"]);
  });

  test("a failed goto in openTab closes the context and frees the tab slot", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { limits: { maxTabs: 1 } });
    driver.failGoto = true;

    await expect(port.openTab("https://example.com/")).rejects.toThrow("ERR_CONNECTION_REFUSED");
    expect(driver.contexts[0].closed).toBe(true);

    driver.failGoto = false;
    await expect(port.openTab()).resolves.toBeString();
  });
});

describe("PlaywrightBrowserPort: selectors", () => {
  test.each(["#login", "input[name='q']", "form > button.primary", "a[href^='https']"])("accepts CSS %s", async (selector) => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    const tabId = await port.openTab();

    await port.click(tabId, selector);
    await port.type(tabId, selector, "x");
    const [clickLocator, typeLocator] = locatorsOfFirstPage(driver);
    expect(clickLocator.clicks).toEqual([selector]);
    expect(typeLocator.typed).toEqual([[selector, "x"]]);
  });

  test.each([
    "text=Log in",
    "xpath=//a",
    "//a",
    "/html/body",
    "css=.x",
    "role=button[name='Save']",
    "button >> visible=true",
    "a >> b",
    "div:has-text('x')",
    "p:text('x')",
    "",
    "   ",
  ])("rejects %s for click and type without touching the page", async (selector) => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    const tabId = await port.openTab();

    await expect(port.click(tabId, selector)).rejects.toBeInstanceOf(InvalidSelectorError);
    await expect(port.type(tabId, selector, "x")).rejects.toBeInstanceOf(InvalidSelectorError);
    expect(driver.contexts[0].pages[0].locators).toHaveLength(0);
  });
});

describe("PlaywrightBrowserPort: browser configuration", () => {
  test("every context disables downloads", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    await port.openTab();
    await port.openTab();

    expect(driver.browsers[0].contextOptions).toEqual([{ acceptDownloads: false }, { acceptDownloads: false }]);
  });

  test("no --no-sandbox by default, even when the preinstalled path exists", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { fileExists: (path) => path === PREINSTALLED_CHROMIUM_PATH });
    await port.openTab();

    expect(driver.launches[0]).toEqual({ headless: true, args: [], executablePath: PREINSTALLED_CHROMIUM_PATH });
  });

  test("--no-sandbox only with the explicit flag", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { noSandbox: true, fileExists: () => true });
    await port.openTab();

    expect(driver.launches[0].args).toEqual(["--no-sandbox"]);
  });

  test("executablePath null launches Playwright's bundled browser", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { executablePath: null, fileExists: () => true });
    await port.openTab();

    expect(driver.launches[0]).toEqual({ headless: true, args: [] });
  });

  test("close closes contexts and the browser, and is idempotent", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    await port.openTab();

    await port.close();
    await port.close();
    expect(driver.contexts[0].closed).toBe(true);
    expect(driver.browsers[0].closed).toBe(true);
    await expect(port.openTab()).rejects.toThrow("closed");
  });
});

describe("browserPortOptionsFromEnv and parseAllowedHosts", () => {
  test("empty environment yields an empty allow-list and no sandbox bypass", () => {
    const options = browserPortOptionsFromEnv({});
    expect(options.policy?.allowedHosts).toEqual([]);
    expect(options.noSandbox).toBe(false);
  });

  test("reads the allow-list and the explicit no-sandbox flag", () => {
    const options = browserPortOptionsFromEnv({ BROWSER_ALLOWED_HOSTS: " Example.com, api.example.com ", BROWSER_NO_SANDBOX: "1" });
    expect(options.policy?.allowedHosts).toEqual(["example.com", "api.example.com"]);
    expect(options.noSandbox).toBe(true);
  });

  test.each(["https://example.com", "example.com:443", "*.example.com", "user@example.com"])("rejects invalid entry %s", (raw) => {
    expect(() => parseAllowedHosts(raw)).toThrow("Invalid host");
  });
});
