import { describe, expect, test } from "bun:test";
import {
  assertAllowedUrl,
  assertCssSelector,
  DisallowedUrlError,
  InvalidSelectorError,
  type BrowserPort,
  type PageSnapshot,
  type TabId,
  type UrlPolicy,
  UnknownTabError,
} from "./port";

const EXAMPLE_POLICY: UrlPolicy = { allowedHosts: ["example.com"] };

interface FakeTab {
  url: string;
  title: string;
  text: string;
  inputs: Record<string, string>;
}

/**
 * In-memory BrowserPort used to exercise the contract without a real browser.
 * Selectors are looked up as plain keys in `inputs`, which is enough to check
 * how the port is expected to behave.
 */
class FakeBrowserPort implements BrowserPort {
  private readonly tabs = new Map<TabId, FakeTab>();
  private nextId = 1;
  closed = false;

  constructor(private readonly policy: UrlPolicy = EXAMPLE_POLICY) {}

  async openTab(url?: string): Promise<TabId> {
    const tabId = `tab-${this.nextId++}`;
    this.tabs.set(tabId, { url: "about:blank", title: "", text: "", inputs: {} });
    if (url !== undefined) await this.navigate(tabId, url);
    return tabId;
  }

  async navigate(tabId: TabId, url: string): Promise<void> {
    const tab = this.require(tabId);
    assertAllowedUrl(url, this.policy);
    tab.url = new URL(url).toString();
    tab.title = `Title of ${tab.url}`;
    tab.text = `Body of ${tab.url}`;
    tab.inputs = {};
  }

  async readPage(tabId: TabId): Promise<PageSnapshot> {
    const tab = this.require(tabId);
    return { tabId, url: tab.url, title: tab.title, text: tab.text };
  }

  async click(tabId: TabId, selector: string): Promise<void> {
    const tab = this.require(tabId);
    if (!(selector in tab.inputs)) throw new Error(`No element for selector: ${selector}`);
  }

  async type(tabId: TabId, selector: string, text: string): Promise<void> {
    const tab = this.require(tabId);
    if (!(selector in tab.inputs)) throw new Error(`No element for selector: ${selector}`);
    tab.inputs[selector] += text;
  }

  async screenshot(tabId: TabId): Promise<Uint8Array> {
    this.require(tabId);
    // PNG signature bytes, enough to tell a screenshot from an empty buffer.
    return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }

  async closeTab(tabId: TabId): Promise<void> {
    this.tabs.delete(tabId);
  }

  async close(): Promise<void> {
    this.tabs.clear();
    this.closed = true;
  }

  /** Test helper: declares a form field so click/type have a target. */
  declareInput(tabId: TabId, selector: string): void {
    this.require(tabId).inputs[selector] = "";
  }

  /** Test helper: current value of a declared field. */
  valueOf(tabId: TabId, selector: string): string {
    return this.require(tabId).inputs[selector] ?? "";
  }

  private require(tabId: TabId): FakeTab {
    const tab = this.tabs.get(tabId);
    if (!tab) throw new UnknownTabError(tabId);
    return tab;
  }
}

describe("BrowserPort contract", () => {
  test("openTab returns distinct ids and optionally navigates", async () => {
    const port = new FakeBrowserPort();
    const blank = await port.openTab();
    const withUrl = await port.openTab("https://example.com/a");

    expect(blank).not.toBe(withUrl);
    expect((await port.readPage(blank)).url).toBe("about:blank");
    expect((await port.readPage(withUrl)).url).toBe("https://example.com/a");
  });

  test("navigate changes the page the tab reports", async () => {
    const port = new FakeBrowserPort();
    const tabId = await port.openTab();
    await port.navigate(tabId, "https://example.com/next");

    const page = await port.readPage(tabId);
    expect(page.url).toBe("https://example.com/next");
    expect(page.tabId).toBe(tabId);
    expect(page.title.length).toBeGreaterThan(0);
    expect(page.text.length).toBeGreaterThan(0);
  });

  test("navigate and readPage reject unknown tabs with UnknownTabError", async () => {
    const port = new FakeBrowserPort();
    await expect(port.navigate("missing", "https://example.com")).rejects.toBeInstanceOf(UnknownTabError);
    await expect(port.readPage("missing")).rejects.toBeInstanceOf(UnknownTabError);
  });

  test("click and type fail when the selector has no element", async () => {
    const port = new FakeBrowserPort();
    const tabId = await port.openTab("https://example.com");

    await expect(port.click(tabId, "#missing")).rejects.toThrow("No element");
    await expect(port.type(tabId, "#missing", "x")).rejects.toThrow("No element");
  });

  test("type appends keystrokes to the target field", async () => {
    const port = new FakeBrowserPort();
    const tabId = await port.openTab("https://example.com/login");
    port.declareInput(tabId, "#user");

    await port.type(tabId, "#user", "ana");
    await port.type(tabId, "#user", "-ph");

    expect(port.valueOf(tabId, "#user")).toBe("ana-ph");
  });

  test("click on a declared element resolves", async () => {
    const port = new FakeBrowserPort();
    const tabId = await port.openTab("https://example.com");
    port.declareInput(tabId, "#submit");

    await expect(port.click(tabId, "#submit")).resolves.toBeUndefined();
  });

  test("click and type reject unknown tabs with UnknownTabError", async () => {
    const port = new FakeBrowserPort();
    await expect(port.click("missing", "#a")).rejects.toBeInstanceOf(UnknownTabError);
    await expect(port.type("missing", "#a", "x")).rejects.toBeInstanceOf(UnknownTabError);
  });

  test("screenshot returns a non-empty byte array for an open tab", async () => {
    const port = new FakeBrowserPort();
    const tabId = await port.openTab("https://example.com");

    const bytes = await port.screenshot(tabId);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(0);
  });

  test("closeTab makes the tab unusable and is idempotent", async () => {
    const port = new FakeBrowserPort();
    const tabId = await port.openTab("https://example.com");

    await port.closeTab(tabId);
    await expect(port.readPage(tabId)).rejects.toBeInstanceOf(UnknownTabError);
    await expect(port.closeTab(tabId)).resolves.toBeUndefined();
  });

  test("close releases everything and is idempotent", async () => {
    const port = new FakeBrowserPort();
    const tabId = await port.openTab("https://example.com");

    await port.close();
    await expect(port.readPage(tabId)).rejects.toBeInstanceOf(UnknownTabError);
    await expect(port.close()).resolves.toBeUndefined();
    expect(port.closed).toBe(true);
  });
});

describe("assertAllowedUrl", () => {
  test.each(["https://example.com", "https://www.example.com/a?q=1"])("accepts allow-listed %s", (url) => {
    expect(assertAllowedUrl(url, EXAMPLE_POLICY).href).toBe(new URL(url).href);
  });

  test("rejects every host when the policy is empty", () => {
    expect(() => assertAllowedUrl("https://example.com")).toThrow(DisallowedUrlError);
  });

  test.each([
    "https://evil.com",
    "https://example.com.evil.com",
    "http://localhost:3000/path?q=1",
    "http://127.0.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "https://user:secret@example.com",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "data:text/html,<script>1</script>",
    "chrome://settings",
    "/relative/path",
    "",
    "not a url",
  ])("rejects %s", (url) => {
    expect(() => assertAllowedUrl(url, EXAMPLE_POLICY)).toThrow(DisallowedUrlError);
  });
});

describe("assertCssSelector", () => {
  test.each([
    "#login",
    "input[name='q']",
    "a[href^='https']",
    "button.primary:not(.disabled)",
    "ul > li:nth-child(2)",
    "div:has(> span.badge)",
    "a[title='x(=]y']",
  ])("accepts plain CSS %s", (selector) => {
    expect(assertCssSelector(selector)).toBe(selector);
  });

  test.each([
    "a[internal:attr=x]",
    "label:internal:label=x",
    "div:has(internal:text=x)",
    "div:has(text=x)",
    ":is(xpath=//a)",
    ":not(text=x)",
    ":has(role=button)",
    "div:has-text(x)",
    "text=x",
    "#a text=x",
    "div:is(css=.x)",
    "div:not(id=x)",
    "div[a=(text=x]",
    "div[a",
    "a[b]c]",
  ])("rejects %s", (selector) => {
    expect(() => assertCssSelector(selector)).toThrow(InvalidSelectorError);
  });
});
