import { existsSync } from "node:fs";
import { type Browser, chromium, type Page } from "playwright";
import { assertAllowedUrl, type BrowserPort, type PageSnapshot, type TabId, UnknownTabError } from "./port";

/** Chromium binary preinstalled in the execution environment, when present. */
export const PREINSTALLED_CHROMIUM_PATH = "/opt/pw-browsers/chromium";

/** Upper bound for visible text returned to the agent, to keep snapshots bounded. */
export const MAX_SNAPSHOT_TEXT_CHARS = 20_000;

export interface PlaywrightBrowserOptions {
  /** Overrides the preinstalled Chromium path. Pass `null` to use Playwright's bundled browser. */
  readonly executablePath?: string | null;
  readonly headless?: boolean;
}

/**
 * BrowserPort backed by Playwright's Chromium driver. The browser is launched
 * lazily on the first `openTab`, and every tab is a separate page in one context.
 */
export class PlaywrightBrowserPort implements BrowserPort {
  private browser: Browser | null = null;
  private readonly pages = new Map<TabId, Page>();
  private nextId = 1;
  private closed = false;

  constructor(private readonly options: PlaywrightBrowserOptions = {}) {}

  async openTab(url?: string): Promise<TabId> {
    this.assertOpen();
    if (url !== undefined) assertAllowedUrl(url);

    const browser = await this.ensureBrowser();
    const context = await browser.newContext();
    const page = await context.newPage();
    const tabId = `tab-${this.nextId++}`;
    this.pages.set(tabId, page);

    if (url !== undefined) await page.goto(url);
    return tabId;
  }

  async navigate(tabId: TabId, url: string): Promise<void> {
    const page = this.requirePage(tabId);
    assertAllowedUrl(url);
    await page.goto(url);
  }

  async readPage(tabId: TabId): Promise<PageSnapshot> {
    const page = this.requirePage(tabId);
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
    const page = this.requirePage(tabId);
    await page.locator(selector).first().click();
  }

  async type(tabId: TabId, selector: string, text: string): Promise<void> {
    const page = this.requirePage(tabId);
    await page.locator(selector).first().pressSequentially(text);
  }

  async screenshot(tabId: TabId): Promise<Uint8Array> {
    const page = this.requirePage(tabId);
    return new Uint8Array(await page.screenshot({ type: "png" }));
  }

  async closeTab(tabId: TabId): Promise<void> {
    const page = this.pages.get(tabId);
    if (!page) return;
    this.pages.delete(tabId);
    await page.context().close();
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    this.pages.clear();
    const browser = this.browser;
    this.browser = null;
    if (browser) await browser.close();
  }

  private async ensureBrowser(): Promise<Browser> {
    if (this.browser) return this.browser;

    const usePreinstalled = this.options.executablePath === undefined && existsSync(PREINSTALLED_CHROMIUM_PATH);
    const launchTarget = usePreinstalled
      ? { executablePath: PREINSTALLED_CHROMIUM_PATH, args: ["--no-sandbox"] }
      : this.options.executablePath
        ? { executablePath: this.options.executablePath }
        : {};

    this.browser = await chromium.launch({
      headless: this.options.headless ?? true,
      ...launchTarget,
    });
    return this.browser;
  }

  private requirePage(tabId: TabId): Page {
    this.assertOpen();
    const page = this.pages.get(tabId);
    if (!page) throw new UnknownTabError(tabId);
    return page;
  }

  private assertOpen(): void {
    if (this.closed) throw new Error("PlaywrightBrowserPort is closed");
  }
}
