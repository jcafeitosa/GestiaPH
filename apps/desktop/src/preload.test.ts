import { describe, expect, test } from "bun:test";
import * as csp from "./csp";
import * as preload from "./preload";

type FakeElement = { httpEquiv?: string; content?: string };

function fakeDocument(opts: { head: boolean; root: boolean }) {
  const listeners: Array<() => void> = [];
  const inserted: FakeElement[] = [];
  const target = { prepend: (el: FakeElement) => inserted.push(el) };
  const doc = {
    head: opts.head ? target : null,
    documentElement: opts.root ? target : null,
    createElement: (): FakeElement => ({}),
    addEventListener: (_type: string, listener: () => void) => listeners.push(listener),
  };
  return { doc: doc as unknown as Document, inserted, fire: () => listeners.forEach((l) => l()) };
}

describe("preload fallback", () => {
  test("constants match csp.ts exactly", () => {
    expect(preload.CSP_ARG_PREFIX).toBe(csp.CSP_ARG_PREFIX);
    expect(preload.DENY_ALL_CSP).toBe(csp.DENY_ALL_CSP);
  });

  test("inserts the policy meta tag into head when present", () => {
    const policy = csp.buildContentSecurityPolicy("https://app.gestiaph.example");
    const { doc, inserted } = fakeDocument({ head: true, root: true });
    preload.applyFallbackCsp(doc, [`${csp.CSP_ARG_PREFIX}${encodeURIComponent(policy)}`]);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]?.httpEquiv).toBe("Content-Security-Policy");
    expect(inserted[0]?.content).toBe(policy);
  });

  test("does not throw when no document target exists yet", () => {
    const { doc, inserted, fire } = fakeDocument({ head: false, root: false });
    expect(() => preload.applyFallbackCsp(doc, [])).not.toThrow();
    expect(inserted).toHaveLength(0);
    fire();
    // Still no target at that point: nothing is inserted, and nothing throws.
    expect(inserted).toHaveLength(0);
  });

  test("missing or undecodable argument falls back to deny-all", () => {
    expect(preload.resolveFallbackPolicy([])).toBe(csp.DENY_ALL_CSP);
    expect(preload.resolveFallbackPolicy([`${csp.CSP_ARG_PREFIX}%E0%A4%A`])).toBe(csp.DENY_ALL_CSP);
  });
});
