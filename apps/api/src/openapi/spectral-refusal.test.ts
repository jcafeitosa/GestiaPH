/**
 * Drift gate for the Spectral refusal exception (.spectral.yaml, rule operation-success-response-or-refusal).
 *
 * The rule requires a 2xx or 3xx response on every OpenAPI operation, except the refusal-only operations that
 * exist to refuse the call by design (501 closed gate, 409 not connected). Those are listed in the rule's `given`
 * filter, method by method. This test derives the expected set from ROUTE_CATALOG (non-devOnly routes whose
 * successStatus is 400 or above) and fails when the ruleset and the catalog disagree in either direction.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ROUTE_CATALOG } from "./catalog";

const RULESET = resolve(import.meta.dir, "../../../../.spectral.yaml");

/** Catalog paths use `:param`; the OpenAPI document and the ruleset use `{param}`. */
const toSpecPath = (path: string): string => path.replace(/:([A-Za-z_]\w*)/g, "{$1}");

/** "METHOD /path" pairs from the refusal rule's given filter, method lowercase, path in spec form. */
function rulesetExemptions(text: string): Set<string> {
  const ruleStart = text.indexOf("operation-success-response-or-refusal:");
  expect(ruleStart).toBeGreaterThan(-1);
  const givenLine = text.slice(ruleStart).split("\n").find((line) => line.trim().startsWith("given:"));
  expect(givenLine).toBeDefined();
  const pairs = [...(givenLine ?? "").matchAll(/@parentProperty=='([^']+)' && @property=='(\w+)'/g)];
  return new Set(pairs.map((m) => `${m[2]} ${m[1]}`));
}

/** "METHOD /path" pairs for catalog operations that are published and answer with a status of 400 or above. */
function catalogRefusals(): Set<string> {
  const out = new Set<string>();
  for (const [key, meta] of Object.entries(ROUTE_CATALOG)) {
    const sep = key.indexOf(" ");
    const method = key.slice(0, sep);
    const path = key.slice(sep + 1);
    const status = (meta as { successStatus?: number; devOnly?: boolean }).successStatus ?? 200;
    const devOnly = (meta as { devOnly?: boolean }).devOnly === true;
    if (devOnly || status < 400) continue;
    out.add(`${method.toLowerCase()} ${toSpecPath(path)}`);
  }
  return out;
}

describe("Spectral refusal exception stays in step with the catalog", () => {
  const text = readFileSync(RULESET, "utf8");

  test("the ruleset exempts exactly the catalog operations that answer 400 or above", () => {
    const expected = catalogRefusals();
    const declared = rulesetExemptions(text);
    expect(expected.size).toBe(9);
    expect([...declared].sort()).toEqual([...expected].sort());
  });

  test("the official success-response rule is off, and the replacement is an error", () => {
    expect(text).toMatch(/^\s{2}operation-success-response: off$/m);
    const block = text.slice(text.indexOf("operation-success-response-or-refusal:"));
    expect(block.slice(0, 600)).toMatch(/severity: error/);
  });
});
