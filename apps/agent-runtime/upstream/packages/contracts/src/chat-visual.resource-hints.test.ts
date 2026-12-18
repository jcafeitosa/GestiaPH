import { describe, expect, test } from "bun:test";
import { withoutResourceHints } from "./chat-visual-resource-hints";

describe("withoutResourceHints", () => {
  test("removes resource hint links", () => {
    expect(withoutResourceHints('<link rel="preconnect" href="https://a.example">')).toBe("");
    expect(withoutResourceHints('<link rel=prefetch href="/x">')).toBe("");
  });

  test("still removes a hint whose tag is much longer than any fixed cap", () => {
    const padding = 'data-x="' + "a".repeat(20_000) + '"';
    const tag = `<link ${padding} rel="preload" href="https://a.example">`;
    expect(withoutResourceHints(tag)).toBe("");
  });

  test("keeps stylesheet links", () => {
    const sheet = '<link rel="stylesheet" href="/app.css">';
    expect(withoutResourceHints(sheet)).toBe(sheet);
  });

  test("does not backtrack on many unterminated link openings", () => {
    const hostile = "<link rel=".repeat(5_000);
    const started = performance.now();
    withoutResourceHints(hostile);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
