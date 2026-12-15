import { describe, expect, test } from "bun:test";
import {
  browserPortOptionsFromEnv,
  type BrowserLauncher,
  DisallowedAddressError,
  type DriverBrowser,
  type DriverContext,
  type DriverLocator,
  type DriverPage,
  type DriverResponse,
  type DriverRoute,
  type DriverWebSocket,
  type HostResolver,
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
  /** Address Chromium reports as connected for a host. `null` simulates an unreported address. */
  readonly connectedAddress = new Map<string, string | null>();
}

const PUBLIC_ADDRESS = "93.184.216.34";

/** Resolver that returns the given answers in order, then repeats the last one. */
function scriptedResolver(...answers: string[][]): HostResolver & { calls: string[] } {
  const calls: string[] = [];
  const resolver = (async (host: string) => {
    calls.push(host);
    const index = Math.min(calls.length - 1, answers.length - 1);
    return answers[index];
  }) as HostResolver & { calls: string[] };
  resolver.calls = calls;
  return resolver;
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
  closed = false;

  constructor(private readonly context: FakeContext) {}

  async close(): Promise<void> {
    this.closed = true;
  }

  url(): string {
    return this.currentUrl;
  }

  async title(): Promise<string> {
    return `Title of ${this.currentUrl}`;
  }

  async goto(url: string, options: { timeout: number }): Promise<DriverResponse | null> {
    this.context.driver.gotoTimeouts.push(options.timeout);
    this.context.driver.gotoCalls.push(url);
    if (this.context.driver.failGoto) throw new Error("net::ERR_CONNECTION_REFUSED");
    const result = await this.context.request(url);
    if (result.aborted) throw new Error("net::ERR_BLOCKED_BY_CLIENT");
    this.currentUrl = result.finalUrl;
    const host = new URL(result.finalUrl).hostname;
    const connected = this.context.driver.network.connectedAddress.has(host)
      ? this.context.driver.network.connectedAddress.get(host)
      : PUBLIC_ADDRESS;
    return {
      serverAddr: async () => (connected === null || connected === undefined ? null : { ipAddress: connected, port: 443 }),
    };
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

class FakeWebSocket implements DriverWebSocket {
  connected = false;
  closedWith: { code?: number; reason?: string } | null = null;

  constructor(private readonly socketUrl: string) {}

  url(): string {
    return this.socketUrl;
  }

  async close(options?: { code?: number; reason?: string }): Promise<void> {
    this.closedWith = options ?? {};
  }

  connectToServer(): void {
    this.connected = true;
  }
}

type WebSocketHandler = (ws: DriverWebSocket) => Promise<void>;

class FakeContext implements DriverContext {
  closed = false;
  readonly routes: Array<{ pattern: string; handler: RouteHandler }> = [];
  readonly webSocketRoutes: Array<{ pattern: string; handler: WebSocketHandler }> = [];
  readonly pages: FakePage[] = [];
  private readonly pageListeners: Array<(page: DriverPage) => void> = [];

  constructor(readonly driver: FakeDriver) {}

  async newPage(): Promise<DriverPage> {
    const page = new FakePage(this);
    this.pages.push(page);
    return page;
  }

  async route(pattern: string, handler: RouteHandler): Promise<void> {
    this.routes.push({ pattern, handler });
  }

  async routeWebSocket(pattern: string, handler: WebSocketHandler): Promise<void> {
    this.webSocketRoutes.push({ pattern, handler });
  }

  on(_event: "page", listener: (page: DriverPage) => void): void {
    this.pageListeners.push(listener);
  }

  /** Simulates a popup opened by a page in this context (window.open, target=_blank). */
  openPopup(): FakePage {
    const popup = new FakePage(this);
    this.pages.push(popup);
    for (const listener of this.pageListeners) listener(popup);
    return popup;
  }

  /** Simulates a page opening a WebSocket. Returns the socket after the guard has decided. */
  async openWebSocket(url: string): Promise<FakeWebSocket> {
    const ws = new FakeWebSocket(url);
    for (const route of this.webSocketRoutes) await route.handler(ws);
    return ws;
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
  readonly contextOptions: Array<{ acceptDownloads: boolean; serviceWorkers: "block" }> = [];

  constructor(private readonly driver: FakeDriver) {}

  async newContext(options: { acceptDownloads: boolean; serviceWorkers: "block" }): Promise<DriverContext> {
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
    hostResolver: scriptedResolver([PUBLIC_ADDRESS]),
    env: {},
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
  test("every context disables downloads and blocks service workers", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    await port.openTab();
    await port.openTab();

    const expected = { acceptDownloads: false, serviceWorkers: "block" };
    expect(driver.browsers[0].contextOptions).toEqual([expected, expected]);
  });

  test("no --no-sandbox by default, even when the preinstalled path exists", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { fileExists: (path) => path === PREINSTALLED_CHROMIUM_PATH });
    await port.openTab();

    expect(driver.launches[0]).toEqual({ headless: true, args: [], executablePath: PREINSTALLED_CHROMIUM_PATH });
  });

  test("--no-sandbox only with the explicit flag", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { noSandbox: true, fileExists: () => true, env: { NODE_ENV: "development" } });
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

describe("PlaywrightBrowserPort: DNS validation", () => {
  test("refuses a host that resolves only to a private address, before launching", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { hostResolver: scriptedResolver(["10.1.2.3"]) });

    await expect(port.openTab("https://example.com/")).rejects.toBeInstanceOf(DisallowedAddressError);
    expect(driver.launches).toHaveLength(0);
  });

  test("refuses a host with mixed public and private results", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { hostResolver: scriptedResolver([PUBLIC_ADDRESS, "192.168.0.5"]) });

    await expect(port.openTab("https://example.com/")).rejects.toBeInstanceOf(DisallowedAddressError);
    expect(driver.launches).toHaveLength(0);
  });

  test("allows a host with several records when every address is public", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { hostResolver: scriptedResolver([PUBLIC_ADDRESS, "203.0.113.7"]) });

    const tabId = await port.openTab("https://example.com/");
    expect((await port.readPage(tabId)).url).toBe("https://example.com/");
  });

  test("denies several records when one of them is private", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { hostResolver: scriptedResolver([PUBLIC_ADDRESS, "203.0.113.7", "172.16.0.4"]) });

    await expect(port.openTab("https://example.com/")).rejects.toBeInstanceOf(DisallowedAddressError);
    expect(driver.launches).toHaveLength(0);
  });

  test("denies a record that is loopback, CGNAT, link-local or non-global IPv6 among public ones", async () => {
    for (const address of ["127.0.0.1", "100.64.1.1", "169.254.10.10", "2001:db8:0:0:0:0:0:1", "fe80::1"]) {
      const driver = new FakeDriver();
      const port = makePort(driver, { hostResolver: scriptedResolver([PUBLIC_ADDRESS, address]) });
      await expect(port.openTab("https://example.com/")).rejects.toBeInstanceOf(DisallowedAddressError);
    }
  });

  test("the post-goto connected address check still applies to multi-record hosts", async () => {
    const driver = new FakeDriver();
    driver.network.connectedAddress.set("example.com", "10.9.9.9");
    const port = makePort(driver, { hostResolver: scriptedResolver([PUBLIC_ADDRESS, "203.0.113.7"]) });

    await expect(port.openTab("https://example.com/")).rejects.toBeInstanceOf(DisallowedAddressError);
    expect(driver.contexts[0].closed).toBe(true);
  });

  test("refuses a host with no address and a failing resolver", async () => {
    const driver = new FakeDriver();
    const empty = makePort(driver, { hostResolver: scriptedResolver([]) });
    await expect(empty.openTab("https://example.com/")).rejects.toBeInstanceOf(DisallowedAddressError);

    const failing = makePort(driver, {
      hostResolver: async () => {
        throw new Error("ENOTFOUND");
      },
    });
    await expect(failing.openTab("https://example.com/")).rejects.toThrow("ENOTFOUND");
    expect(driver.launches).toHaveLength(0);
  });

  test("rebinding: a second lookup that returns a private address is blocked by the request guard", async () => {
    const driver = new FakeDriver();
    const resolver = scriptedResolver([PUBLIC_ADDRESS], ["10.0.0.9"]);
    const port = makePort(driver, { hostResolver: resolver });

    await expect(port.openTab("https://example.com/")).rejects.toThrow("ERR_BLOCKED_BY_CLIENT");
    expect(resolver.calls).toEqual(["example.com", "example.com"]);
    expect(driver.contexts[0].closed).toBe(true);
  });

  test("rebinding: Chromium connecting to a private address is caught on the response", async () => {
    const driver = new FakeDriver();
    driver.network.connectedAddress.set("example.com", "127.0.0.1");
    const port = makePort(driver, { hostResolver: scriptedResolver([PUBLIC_ADDRESS]) });

    await expect(port.openTab("https://example.com/")).rejects.toBeInstanceOf(DisallowedAddressError);
    expect(driver.contexts[0].closed).toBe(true);
  });

  test("fails closed when the connected address is not reported", async () => {
    const driver = new FakeDriver();
    driver.network.connectedAddress.set("example.com", null);
    const port = makePort(driver);

    await expect(port.openTab("https://example.com/")).rejects.toThrow("not reported");
    expect(driver.contexts[0].closed).toBe(true);
  });
});

describe("PlaywrightBrowserPort: --no-sandbox in production", () => {
  test.each([
    { NODE_ENV: "production" },
    { APP_ENV: "production" },
    { NODE_ENV: "development", APP_ENV: " Production " },
  ])("refuses to start with noSandbox when %o", (env) => {
    const driver = new FakeDriver();
    expect(() => makePort(driver, { noSandbox: true, env })).toThrow("refused");
    expect(driver.launches).toHaveLength(0);
  });

  test("allows noSandbox in development and passes the flag to the launcher", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { noSandbox: true, env: { NODE_ENV: "development", APP_ENV: "test" } });
    await port.openTab();

    expect(driver.launches[0].args).toEqual(["--no-sandbox"]);
  });

  test("production without noSandbox starts normally", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { env: { NODE_ENV: "production" } });
    await expect(port.openTab()).resolves.toBeString();
    expect(driver.launches[0].args).toEqual([]);
  });
});

describe("PlaywrightBrowserPort: WebSockets", () => {
  test("connects a WebSocket to an allow-listed public host", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    await port.openTab();

    const ws = await driver.contexts[0].openWebSocket("wss://example.com/feed");
    expect(ws.connected).toBe(true);
    expect(ws.closedWith).toBeNull();
  });

  test.each([
    "ws://127.0.0.1:9000/",
    "wss://[::1]/",
    "ws://169.254.169.254/latest",
    "wss://evil.net/feed",
    "ws://localhost:8080/",
  ])("closes a WebSocket to %s without connecting", async (url) => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    await port.openTab();

    const ws = await driver.contexts[0].openWebSocket(url);
    expect(ws.connected).toBe(false);
    expect(ws.closedWith?.code).toBe(1008);
  });

  test("closes a WebSocket whose host resolves to a private address", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { hostResolver: scriptedResolver(["10.0.0.4"]) });
    await port.openTab();

    const ws = await driver.contexts[0].openWebSocket("wss://example.com/feed");
    expect(ws.connected).toBe(false);
  });
});

describe("PlaywrightBrowserPort: popups", () => {
  test("a popup is closed and does not exceed maxTabs", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { limits: { maxTabs: 1 } });
    const tabId = await port.openTab("https://example.com/");

    const popup = driver.contexts[0].openPopup();
    await Promise.resolve();
    expect(popup.closed).toBe(true);
    expect(driver.contexts[0].pages[0].closed).toBe(false);

    await expect(port.openTab()).rejects.toBeInstanceOf(BrowserLimitError);
    expect((await port.readPage(tabId)).url).toBe("https://example.com/");
  });

  test("popups from every tab are closed, and the main page of each tab stays open", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { limits: { maxTabs: 2 } });
    await port.openTab();
    await port.openTab();

    const popups = driver.contexts.map((context) => context.openPopup());
    await Promise.resolve();
    expect(popups.every((popup) => popup.closed)).toBe(true);
    expect(driver.contexts.every((context) => !context.pages[0].closed)).toBe(true);
  });
});

describe("PlaywrightBrowserPort: Playwright pseudo-classes and quoted selectors", () => {
  test.each([
    "button:right-of(#a)",
    "input:left-of(label)",
    "li:above(#x)",
    "li:below(#x)",
    "div:near(#x)",
    "button:visible",
    "p:has-text('x')",
    "p:text-is('x')",
    "p:text-matches('x')",
    "li:nth-match(a, 2)",
    "div:light(a)",
    ":internal:role=button",
  ])("rejects the Playwright pseudo-class or engine in %s", async (selector) => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    const tabId = await port.openTab();
    await expect(port.click(tabId, selector)).rejects.toBeInstanceOf(InvalidSelectorError);
    expect(driver.contexts[0].pages[0].locators).toHaveLength(0);
  });

  test.each(["'#login'", "\"#login\"", "`#login`", "div text=Log", "div >> .a", "#a internal:text=x", "xpath=//a"])(
    "rejects engine or quoted syntax in %s",
    async (selector) => {
      const driver = new FakeDriver();
      const port = makePort(driver);
      const tabId = await port.openTab();
      await expect(port.click(tabId, selector)).rejects.toBeInstanceOf(InvalidSelectorError);
    },
  );
});

describe("PlaywrightBrowserPort: egress proxy", () => {
  const PROXY_IP = "10.20.0.5";
  /** Target hosts resolve publicly; the proxy host resolves to its internal address. */
  const proxyResolver: HostResolver = async (host) => (host === "browser-egress" ? [PROXY_IP] : [PUBLIC_ADDRESS]);

  test("a set proxy is passed to the launcher", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { proxyServer: "http://browser-egress:3128" });
    await port.openTab();

    expect(driver.launches[0].proxy).toEqual({ server: "http://browser-egress:3128" });
  });

  test("an unset proxy is not passed to the launcher", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver);
    await port.openTab();

    expect("proxy" in driver.launches[0]).toBe(false);
  });

  test("proxy settings are read from BROWSER_PROXY_SERVER", () => {
    const options = browserPortOptionsFromEnv({ BROWSER_PROXY_SERVER: "http://browser-egress:3128" });
    expect(options.proxyServer).toBe("http://browser-egress:3128");
  });

  test.each([
    "http://user:pw@browser-egress:3128",
    "http://user@browser-egress:3128",
    "socks5://browser-egress:1080",
    "file:///etc/passwd",
    "ftp://browser-egress:21",
    "http://browser-egress",
    "http://browser-egress:3128/path",
    "http://browser-egress:3128?x=1",
    "not a url",
  ])("refuses the proxy %s", (proxyServer) => {
    const driver = new FakeDriver();
    expect(() => makePort(driver, { proxyServer })).toThrow("BROWSER_PROXY_SERVER");
    expect(driver.launches).toHaveLength(0);
  });

  test("with a proxy, the connected address must be the proxy's own address", async () => {
    const driver = new FakeDriver();
    driver.network.connectedAddress.set("example.com", PROXY_IP);
    const port = makePort(driver, { proxyServer: "http://browser-egress:3128", hostResolver: proxyResolver });

    const tabId = await port.openTab("https://example.com/");
    expect((await port.readPage(tabId)).url).toBe("https://example.com/");
  });

  test("with a proxy, a connection that bypasses it is refused", async () => {
    const driver = new FakeDriver();
    driver.network.connectedAddress.set("example.com", "203.0.113.50");
    const port = makePort(driver, { proxyServer: "http://browser-egress:3128", hostResolver: proxyResolver });

    await expect(port.openTab("https://example.com/")).rejects.toThrow("not made through the proxy");
    expect(driver.contexts[0].closed).toBe(true);
  });

  test("with a proxy, the in-process target checks still apply", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { proxyServer: "http://browser-egress:3128", hostResolver: proxyResolver });

    await expect(port.openTab("http://127.0.0.1/")).rejects.toBeInstanceOf(DisallowedUrlError);
    await expect(port.openTab("https://evil.net/")).rejects.toBeInstanceOf(DisallowedUrlError);
  });
});

describe("PlaywrightBrowserPort: --no-sandbox environment guard (three-state)", () => {
  test("refuses when NODE_ENV and APP_ENV are unset", () => {
    const driver = new FakeDriver();
    expect(() => makePort(driver, { noSandbox: true, env: {} })).toThrow("refused");
    expect(driver.launches).toHaveLength(0);
  });

  test("an explicit BROWSER_ENV_OVERRIDE allows the unknown state", async () => {
    const driver = new FakeDriver();
    const port = makePort(driver, { noSandbox: true, env: { BROWSER_ENV_OVERRIDE: "local-ci" } });
    await port.openTab();
    expect(driver.launches[0].args).toEqual(["--no-sandbox"]);
  });

  test.each(["prd", "live", "Prod-eu", "staging", "qa"])("refuses the unknown environment value %s", (value) => {
    const driver = new FakeDriver();
    expect(() => makePort(driver, { noSandbox: true, env: { NODE_ENV: value } })).toThrow("refused");
    expect(driver.launches).toHaveLength(0);
  });

  test.each(["prd", "staging"])("an override may unlock %s, but not prod or live", (value) => {
    const driver = new FakeDriver();
    expect(() => makePort(driver, { noSandbox: true, env: { NODE_ENV: value, BROWSER_ENV_OVERRIDE: "1" } })).not.toThrow();
  });

  test.each(["live", "Prod-eu"])("an override never unlocks %s", (value) => {
    const driver = new FakeDriver();
    expect(() => makePort(driver, { noSandbox: true, env: { APP_ENV: value, BROWSER_ENV_OVERRIDE: "1" } })).toThrow(
      "refused",
    );
  });

  test.each([
    { NODE_ENV: "development" },
    { NODE_ENV: " TEST " },
    { NODE_ENV: "development", APP_ENV: "test" },
  ])("explicit development or test is allowed: %o", (env) => {
    const driver = new FakeDriver();
    expect(() => makePort(driver, { noSandbox: true, env })).not.toThrow();
  });

  test("refuses the short production name 'prod'", () => {
    const driver = new FakeDriver();
    expect(() => makePort(driver, { noSandbox: true, env: { NODE_ENV: "prod" } })).toThrow("production");
  });

  test("refuses 'PRODUCTION ' with trailing space and mixed case", () => {
    const driver = new FakeDriver();
    expect(() => makePort(driver, { noSandbox: true, env: { APP_ENV: "PRODUCTION " } })).toThrow("production");
  });

  test("an override does not allow production", () => {
    const driver = new FakeDriver();
    expect(() =>
      makePort(driver, { noSandbox: true, env: { NODE_ENV: "production", BROWSER_ENV_OVERRIDE: "1" } }),
    ).toThrow("production");
  });

  test("the default path reads the real process.env", () => {
    const saved = { NODE_ENV: process.env.NODE_ENV, APP_ENV: process.env.APP_ENV, OVR: process.env.BROWSER_ENV_OVERRIDE };
    try {
      const driver = new FakeDriver();
      const options = browserPortOptionsFromEnv();

      process.env.NODE_ENV = "production";
      expect(() => new PlaywrightBrowserPort({ ...options, noSandbox: true, launcher: driver.launcher })).toThrow(
        "production",
      );

      delete process.env.NODE_ENV;
      delete process.env.APP_ENV;
      delete process.env.BROWSER_ENV_OVERRIDE;
      expect(() => new PlaywrightBrowserPort({ ...options, noSandbox: true, launcher: driver.launcher })).toThrow(
        "refused",
      );

      process.env.APP_ENV = "development";
      expect(() => new PlaywrightBrowserPort({ ...options, noSandbox: true, launcher: driver.launcher })).not.toThrow();
    } finally {
      for (const [key, value] of Object.entries({ NODE_ENV: saved.NODE_ENV, APP_ENV: saved.APP_ENV, BROWSER_ENV_OVERRIDE: saved.OVR })) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});
