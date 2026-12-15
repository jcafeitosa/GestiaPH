import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

// RF-169 (#441): dev/test fixture resets must stay out of the production module graph. The reset and seed
// helpers live in per-module fixture-store.ts files, imported only by the seed registry (db/seed) and test
// suites; every reset refuses outside dev/test via assertOwnerHelperAllowed. The E0 dev store is loaded
// lazily from dev-auth branches only, so production never bundles or reads it. This scan keeps it that way.

const SRC = resolve(import.meta.dir, ".");
const SEED_DIR = resolve(SRC, "db/seed");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

const files = sourceFiles(SRC);
const read = (file: string) => readFileSync(file, "utf8");
const isFixtureStore = (file: string) => file.endsWith("fixture-store.ts");

describe("fixture boundary (RF-169): resets and the dev store stay out of production", () => {
  test("the scan reads the api sources", () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files.some((file) => file.endsWith("modules/governance/fixture-store.ts"))).toBe(true);
  });

  test("only the seed registry imports fixture-store modules", () => {
    const offenders = files.filter(
      (file) =>
        !file.startsWith(SEED_DIR) &&
        !isFixtureStore(file) &&
        /from\s+["'][^"']*fixture-store\.ts["']/.test(read(file)),
    );
    expect(offenders.map((file) => relative(SRC, file))).toEqual([]);
  });

  test("every fixture reset is guarded by assertOwnerHelperAllowed", () => {
    const unguarded: string[] = [];
    for (const file of files.filter(isFixtureStore)) {
      const text = read(file);
      for (const match of text.matchAll(/export async function (reset\w+)\(/g)) {
        const body = text.slice(match.index, text.indexOf("\nexport ", match.index + 10) === -1 ? undefined : text.indexOf("\nexport ", match.index + 10));
        if (!body.includes("assertOwnerHelperAllowed()")) {
          unguarded.push(`${relative(SRC, file)}:${match[1]}`);
        }
      }
    }
    expect(unguarded).toEqual([]);
  });

  test("production store modules export no reset", () => {
    for (const rel of ["modules/governance/store.ts", "modules/signatures/store.ts"]) {
      expect(read(resolve(SRC, rel))).not.toMatch(/export async function reset/);
    }
  });

  test("dev-auth handler modules load the dev store lazily, never statically", () => {
    const lazyOnly = [
      "tenant/guard.ts",
      "tenant/routes.ts",
      "modules/communications/handlers.ts",
      "integrations/openbot/memberships.ts",
      "modules/governance/store.ts",
      "modules/signatures/store.ts",
    ];
    for (const rel of lazyOnly) {
      const lines = read(resolve(SRC, rel)).split("\n");
      const staticImports = lines.filter((line) => /^\s*import\s.*dev-store/.test(line));
      expect(staticImports).toEqual([]);
    }
  });
});
