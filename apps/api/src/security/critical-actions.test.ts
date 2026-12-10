// M53 anti-fraud: every mutable route in app.ts must be classified in critical-actions.ts.
// Reads app.ts as source text, so no database or server is needed. Other threads add routes concurrently; a new
// route without a classification fails here with the instruction to add one.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { classifyRoute, CRITICAL_ACTIONS } from "./critical-actions.ts";

const APP_SOURCE = readFileSync(fileURLToPath(new URL("../app.ts", import.meta.url)), "utf8");

// Matches registrations such as `.post("/v1/persons", ...` and `.delete("/v1/wifi/credentials/:id", ...`.
// Read routes (.get, .all) are not matched: they change no state.
const MUTABLE_ROUTE_RE = /\.(post|put|patch|delete)\(\s*"([^"]+)"/g;

function mutableRoutesInApp(): { method: string; path: string }[] {
  const routes: { method: string; path: string }[] = [];
  for (const [, method = "", path = ""] of APP_SOURCE.matchAll(MUTABLE_ROUTE_RE)) {
    routes.push({ method: method.toUpperCase(), path });
  }
  return routes;
}

const key = (method: string, path: string) => `${method} ${path}`;

describe("critical actions inventory", () => {
  const routes = mutableRoutesInApp();

  test("app.ts exposes mutable routes to scan", () => {
    expect(routes.length).toBeGreaterThan(0);
  });

  test("every mutable route in app.ts is classified", () => {
    const classified = new Set(CRITICAL_ACTIONS.map((entry) => key(entry.method, entry.path)));
    const unclassified = routes
      .filter((route) => !classified.has(key(route.method, route.path)))
      .map(
        (route) =>
          `${route.method} ${route.path} is not classified in apps/api/src/security/critical-actions.ts. ` +
          `Add an entry there and set classification to "critical" if it moves money, changes roles, access or ` +
          `council limits, edits or deletes controlled records, exports data, or changes anti-fraud configuration; ` +
          `otherwise set "routine" with a concrete reason.`,
      );
    expect(unclassified).toEqual([]);
  });

  test("every classified entry still matches a mutable route (no stale entries)", () => {
    const inApp = new Set(routes.map((route) => key(route.method, route.path)));
    const stale = CRITICAL_ACTIONS.filter((entry) => !inApp.has(key(entry.method, entry.path))).map(
      (entry) =>
        `${entry.method} ${entry.path} (${entry.action}) has no matching route in apps/api/src/app.ts. ` +
        `Remove it from critical-actions.ts or restore the route.`,
    );
    expect(stale).toEqual([]);
  });

  test("critical entries carry risk of at least medium, at least one signal and a reason", () => {
    const problems = CRITICAL_ACTIONS.filter((entry) => entry.classification === "critical").flatMap((entry) => {
      const label = `${entry.method} ${entry.path} (${entry.action})`;
      const out: string[] = [];
      if (entry.risk === "low") out.push(`${label} is critical but has risk "low"; use medium or higher.`);
      if (entry.signals.length === 0) out.push(`${label} is critical but lists no signals for the risk evaluation.`);
      if (entry.reason.trim().length === 0) out.push(`${label} is critical but has no reason.`);
      return out;
    });
    expect(problems).toEqual([]);
  });

  test("routine entries still state a reason", () => {
    const missing = CRITICAL_ACTIONS.filter((entry) => entry.classification === "routine" && !entry.reason.trim()).map(
      (entry) => `${entry.method} ${entry.path} (${entry.action}) is routine but has no reason.`,
    );
    expect(missing).toEqual([]);
  });

  test("no method+path appears twice", () => {
    const seen = new Map<string, number>();
    for (const entry of CRITICAL_ACTIONS) {
      const k = key(entry.method, entry.path);
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
    const duplicates = [...seen].filter(([, count]) => count > 1).map(([k]) => `${k} is listed more than once.`);
    expect(duplicates).toEqual([]);
  });

  test("classifyRoute finds a route by method and path", () => {
    expect(classifyRoute("post", "/v1/documents/assets/:id/publish")?.classification).toBe("critical");
    expect(classifyRoute("POST", "/v1/does-not-exist")).toBeUndefined();
  });
});
