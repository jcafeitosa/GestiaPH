// RF-110 (#382): headings must render in the display face -- `--font-heading` is loaded from
// fontsource, defined in the theme tokens and applied to h1-h4 in the base layer.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const CSS = readFileSync(join(import.meta.dir, "styles.css"), "utf8");

describe("heading font (RF-110)", () => {
  test("the display face is imported and backs the --font-heading token", () => {
    expect(CSS).toContain('@import "@fontsource-variable/space-grotesk"');
    expect(CSS).toMatch(/--font-heading:\s*"Space Grotesk Variable"/);
  });

  test("h1-h4 take the heading token in the base layer", () => {
    expect(CSS).toMatch(/h1,\s*h2,\s*h3,\s*h4\s*\{[^}]*font-family:\s*var\(--font-heading\)/);
  });
});
