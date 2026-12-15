// RF-109 (#381): the focus ring must meet WCAG 1.4.11 non-text contrast (3:1). A ring at 50% opacity
// (`ring-ring/50`) blends toward the background and drops below that ratio, so no component may use it.
import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dir, "..");
const STYLES = readFileSync(join(SRC, "styles.css"), "utf8");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".test.tsx")
      ? [full]
      : [];
  });
}

function tokenHex(block: string, name: string): string {
  const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match?.[1]) throw new Error(`token ${name} not found`);
  return match[1];
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

describe("focus ring (RF-109)", () => {
  test("no component uses the 50%-opacity ring token", () => {
    const offenders = sourceFiles(SRC).filter((file) => readFileSync(file, "utf8").includes("ring-ring/50"));
    expect(offenders.map((file) => file.slice(SRC.length + 1))).toEqual([]);
  });

  test("the --ring token reaches 3:1 (WCAG 1.4.11) on the background in both themes", () => {
    const light = STYLES.slice(STYLES.indexOf(":root {"), STYLES.indexOf(".dark {"));
    const dark = STYLES.slice(STYLES.indexOf(".dark {"));
    for (const block of [light, dark]) {
      expect(contrast(tokenHex(block, "--ring"), tokenHex(block, "--background"))).toBeGreaterThanOrEqual(3);
      expect(contrast(tokenHex(block, "--ring"), tokenHex(block, "--card"))).toBeGreaterThanOrEqual(3);
    }
  });
});
