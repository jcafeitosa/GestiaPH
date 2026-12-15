// RF-103 (#375): changing the theme is announced through a polite live region, and the
// toggle target stays at least 40 px on desktop. Static markup: the SSR snapshot of
// useTheme is "system", so the announcement reads the system choice.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeToggle } from "./ThemeToggle.tsx";

describe("ThemeToggle", () => {
  test("announces the current theme in a visually hidden live region", () => {
    const html = renderToStaticMarkup(<ThemeToggle />);
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Tema:");
    expect(html).toContain("sr-only");
  });

  test("keeps a 40 px desktop target and names the next choice", () => {
    const html = renderToStaticMarkup(<ThemeToggle />);
    expect(html).toContain("md:size-10");
    expect(html).toMatch(/aria-label="Cambiar a \w+"/);
  });
});
