import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { mockApi } from "./support/api-mock";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const BLOCKING_IMPACTS = new Set(["serious", "critical"]);

const ROUTES = ["/entrar", "/cadastro", "/recuperar"];
const THEMES = ["light", "dark"] as const;

type Theme = (typeof THEMES)[number];

/**
 * Known serious/critical axe violations, one entry per (route, theme, rule). Each entry is a gap
 * that is still open: the test fails when it is fixed (remove the entry) and when a new one appears.
 * Empty when the public auth pages pass WCAG 2.1 AA at serious/critical level.
 */
const KNOWN_VIOLATIONS: { route: string; theme: Theme; rule: string; reason: string }[] = [];

type Finding = { route: string; theme: Theme; rule: string; impact: string; nodes: number };

test.describe("accesibilidad (axe WCAG 2.1 AA) en rutas públicas", () => {
  for (const route of ROUTES) {
    for (const theme of THEMES) {
      test(`${route} en tema ${theme} sin violaciones serias o críticas`, async ({ page }) => {
        await mockApi(page, { account: null });
        await page.emulateMedia({ colorScheme: theme });
        await page.addInitScript((choice) => {
          window.localStorage.setItem("gestiaph-theme", choice);
        }, theme);

        await page.goto(route);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect
          .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
          .toBe(theme === "dark");

        const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
        // Guards against a vacuous run: axe must have evaluated rules on this page.
        expect(results.passes.length + results.violations.length).toBeGreaterThan(0);
        const findings: Finding[] = results.violations
          .filter((v) => BLOCKING_IMPACTS.has(v.impact ?? ""))
          .map((v) => ({
            route,
            theme,
            rule: v.id,
            impact: v.impact ?? "",
            nodes: v.nodes.length,
          }));

        const known = KNOWN_VIOLATIONS.filter((k) => k.route === route && k.theme === theme).map((k) => k.rule);
        const actual = findings.map((f) => f.rule);

        // Exact match: a new violation fails, and a fixed known one fails until its entry is removed.
        expect(actual.sort(), JSON.stringify(findings, null, 2)).toEqual([...known].sort());
      });
    }
  }
});
