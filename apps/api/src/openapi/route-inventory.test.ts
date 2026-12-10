/**
 * Route inventory gate (ratchet). Measures every catalog route that is not devOnly and not OPTIONS on two axes:
 *
 * - hasSchema: public-trivial routes (access "public" or "delegated": health, metadata, OAuth stubs) are exempt.
 *   Every other route must declare `response`, and a POST/PUT/PATCH route must also declare `body`.
 * - hasHttpTest: some *.test.ts under apps/api/src or packages requests the route. This is a textual heuristic,
 *   not a parser, and is deliberately loose:
 *   1. Path literals: every quoted or template literal that holds an API path is a probe. A path starts at the first
 *      "/v1", "/api", "/.well-known", "/health" or "/openapi" segment, so "http://localhost/v1/x" and "${base}/v1/x" count.
 *      Query strings are dropped. `${...}` matches one path segment, as does a `:param` in the catalog. A `*` matches any
 *      suffix. A literal that ends in "/" is a prefix, so "/v1/pqrs/" + id matches "/v1/pqrs/:id" but not "/v1/pqrs".
 *   2. Method: the nearest method token within 200 characters of the literal decides it: `"POST"`, `method: "PATCH"` or
 *      `.post(`. The probe must equal the route method. A probe with no token nearby (e.g. `call(method, path)`) matches
 *      any method. Routes registered as ALL match any method.
 *   3. Excluded: every file under apps/api/src/openapi/ (this file and the generic suites that would cover everything).
 *
 * Ratchet: inventory-baseline.json (next to this file) lists the keys still missing a schema (missingSchema) or a test
 * (missingTest). The test fails when:
 * - a route misses a schema or a test and is not in the baseline (a new gap), or
 * - a baseline key no longer misses it (fixed, or removed from the catalog). Then the baseline must shrink.
 * Regenerate with: UPDATE_INVENTORY=1 bun test src/openapi/route-inventory.test.ts (from apps/api).
 */
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { splitKey } from "./build-spec.ts";
import { ROUTE_CATALOG } from "./catalog.ts";
import type { RouteMeta } from "./types.ts";

const HERE = import.meta.dir;
const REPO = resolve(HERE, "../../../..");
const BASELINE_PATH = join(HERE, "inventory-baseline.json");
const UPDATE = process.env.UPDATE_INVENTORY === "1";
const SEARCH_ROOTS = [resolve(REPO, "apps/api/src"), resolve(REPO, "packages")];
const SKIP_DIRS = new Set(["node_modules", ".git", "dist"]);
const METHODS_WITH_BODY = new Set(["POST", "PUT", "PATCH"]);
const METHOD_WINDOW = 200;

interface Baseline {
  missingSchema: string[];
  missingTest: string[];
}

interface Probe {
  path: string;
  method: string | undefined;
}

interface Measured {
  total: number;
  withSchema: number;
  withTest: number;
  missingSchema: string[];
  missingTest: string[];
}

function testFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || full === HERE) continue;
      testFiles(full, out);
    } else if (entry.name.endsWith(".test.ts")) {
      out.push(full);
    }
  }
  return out;
}

const LITERAL = /(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
const PATH_START = /\/(?:v1|api|\.well-known|health|openapi)(?=[/?]|$)/;
const METHOD_TOKEN = /"(GET|POST|PUT|PATCH|DELETE)"|'(GET|POST|PUT|PATCH|DELETE)'|\.(get|post|put|patch|delete)\(/g;

/** Turns one literal into an API path probe, or null when it holds no API path. */
function probePath(raw: string): string | null {
  let text = raw;
  const origin = /^https?:\/\/[^/]+(\/.*)?$/.exec(text);
  if (origin) text = origin[1] ?? "/";
  const start = PATH_START.exec(text);
  if (start === null) return null;
  const path = text.slice(start.index).split("?")[0] ?? "";
  return path.replace(/\$\{[^}]*\}/g, ":p");
}

/** Every API path probe of one test file, with the nearest method token applied. */
function probesOf(source: string): Probe[] {
  const tokens: { index: number; method: string }[] = [];
  for (const match of source.matchAll(METHOD_TOKEN)) {
    const method = (match[1] ?? match[2] ?? match[3] ?? "").toUpperCase();
    tokens.push({ index: match.index ?? 0, method });
  }
  const probes: Probe[] = [];
  for (const match of source.matchAll(LITERAL)) {
    const path = probePath(match[2] ?? "");
    if (path === null) continue;
    const at = match.index ?? 0;
    let method: string | undefined;
    let best = METHOD_WINDOW + 1;
    for (const token of tokens) {
      const distance = Math.abs(token.index - at);
      if (distance <= METHOD_WINDOW && distance < best) {
        best = distance;
        method = token.method;
      }
    }
    probes.push({ path, method });
  }
  return probes;
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Catalog path to a regex: ":param" and "${...}" match one segment, a "*" segment matches any suffix. */
function routeRegex(routePath: string): RegExp {
  const body = routePath
    .split("/")
    .map((segment) => {
      if (segment === "*") return ".*";
      if (segment.startsWith(":")) return "[^/]+";
      return escapeRegex(segment);
    })
    .join("/");
  return new RegExp(`^${body}$`);
}

function pathMatches(probe: string, route: RegExp): boolean {
  if (probe.length > 1 && probe.endsWith("/")) {
    // A prefix literal: it is complete only when the route adds exactly one segment after it.
    return route.test(`${probe.replace(/\/+$/, "")}/x`);
  }
  return route.test(probe);
}

function methodMatches(probe: string | undefined, routeMethod: string): boolean {
  if (routeMethod === "ALL" || probe === undefined) return true;
  return probe === routeMethod;
}

function isPublicTrivial(meta: RouteMeta): boolean {
  return meta.access === "public" || meta.access === "delegated";
}

function hasSchema(key: string, meta: RouteMeta): boolean {
  if (isPublicTrivial(meta)) return true;
  if (meta.response === undefined) return false;
  const { method } = splitKey(key);
  return !METHODS_WITH_BODY.has(method) || meta.body !== undefined || meta.noBody === true;
}

function measure(): Measured {
  const probes = SEARCH_ROOTS.flatMap((root) => testFiles(root)).flatMap((file) =>
    probesOf(readFileSync(file, "utf8")),
  );

  const universe = Object.entries(ROUTE_CATALOG)
    .filter(
      ([key, meta]) =>
        meta.devOnly !== true && splitKey(key).method !== "OPTIONS" && !splitKey(key).path.startsWith("/openapi"),
    )
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const missingSchema: string[] = [];
  const missingTest: string[] = [];
  let withSchema = 0;
  let withTest = 0;
  for (const [key, meta] of universe) {
    const { method, path } = splitKey(key);
    const route = routeRegex(path);
    const covered = probes.some((probe) => methodMatches(probe.method, method) && pathMatches(probe.path, route));
    if (hasSchema(key, meta)) withSchema++;
    else missingSchema.push(key);
    if (covered) withTest++;
    else missingTest.push(key);
  }
  return { total: universe.length, withSchema, withTest, missingSchema, missingTest };
}

function readBaseline(): Baseline {
  return JSON.parse(readFileSync(BASELINE_PATH, "utf8")) as Baseline;
}

function writeBaseline(measured: Measured): void {
  const baseline = {
    _comment:
      "Ratchet for route-inventory.test.ts. Regenerate: UPDATE_INVENTORY=1 bun test src/openapi/route-inventory.test.ts",
    missingSchema: measured.missingSchema,
    missingTest: measured.missingTest,
  };
  writeFileSync(BASELINE_PATH, `${JSON.stringify(baseline, null, 2)}\n`);
}

const measured = measure();
if (UPDATE) writeBaseline(measured);

/** Keys present in one list and absent from the other. */
function difference(from: string[], minus: string[]): string[] {
  const exclude = new Set(minus);
  return from.filter((key) => !exclude.has(key));
}

describe("route inventory", () => {
  test("prints the summary table", () => {
    const pct = (n: number) => `${((n / measured.total) * 100).toFixed(1)}%`;
    const rows = [
      ["metric", "routes", "share"],
      ["total (non-devOnly, non-OPTIONS)", String(measured.total), "100.0%"],
      ["with schema", String(measured.withSchema), pct(measured.withSchema)],
      ["with HTTP test", String(measured.withTest), pct(measured.withTest)],
      ["missing schema", String(measured.missingSchema.length), pct(measured.missingSchema.length)],
      ["missing HTTP test", String(measured.missingTest.length), pct(measured.missingTest.length)],
    ];
    const width = Math.max(...rows.map((row) => row[0]?.length ?? 0));
    console.log("\nRoute inventory (apps/api/src/openapi/route-inventory.test.ts)");
    for (const [name, count, share] of rows) {
      console.log(`${(name ?? "").padEnd(width)}  ${(count ?? "").padStart(6)}  ${(share ?? "").padStart(7)}`);
    }
    expect(measured.withSchema + measured.missingSchema.length).toBe(measured.total);
  });

  const baseline = readBaseline();

  // Hard gate (no baseline escape): every documented route declares its request and response schemas.
  test("every route declares its schemas (100%)", () => {
    expect(measured.missingSchema).toEqual([]);
  });

  test("no route is missing a schema unless it is in the baseline", () => {
    expect(difference(measured.missingSchema, baseline.missingSchema)).toEqual([]);
  });

  test("no route is missing an HTTP test unless it is in the baseline", () => {
    expect(difference(measured.missingTest, baseline.missingTest)).toEqual([]);
  });

  test("baseline entries that are fixed (or removed) are dropped from the baseline", () => {
    expect(difference(baseline.missingSchema, measured.missingSchema)).toEqual([]);
    expect(difference(baseline.missingTest, measured.missingTest)).toEqual([]);
  });
});
