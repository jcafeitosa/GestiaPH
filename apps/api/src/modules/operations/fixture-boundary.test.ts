import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, test } from "bun:test";

const SRC = resolve(import.meta.dir, "../..");
const FIXTURE_MODULES = new Set([
  resolve(import.meta.dir, "fixture-store.ts"),
  resolve(import.meta.dir, "resident-fixture.ts"),
]);
const PRIVILEGED_MODULES = new Set([
  ...FIXTURE_MODULES,
  resolve(SRC, "tenant/owner-write.ts"),
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return name.endsWith(".ts") && !name.endsWith(".d.ts") ? [resolve(full)] : [];
  });
}

function importSpecifiers(source: string): string[] {
  const specifiers: string[] = [];
  for (const match of source.matchAll(/\b(?:import|export)\s+(?!["'])(?!\s*\()[^;]*?\s+from\s+["']([^"']+)["']/g)) {
    specifiers.push(match[1]!);
  }
  for (const match of source.matchAll(/\bimport\s*["']([^"']+)["']/g)) {
    specifiers.push(match[1]!);
  }
  for (const match of source.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)) {
    specifiers.push(match[1]!);
  }
  return specifiers;
}

function resolveLocalImport(
  importer: string,
  specifier: string,
  sources: Map<string, string>,
): string | undefined {
  if (!specifier.startsWith(".")) return undefined;
  const candidate = resolve(dirname(importer), specifier);
  const paths = [candidate, `${candidate}.ts`, `${candidate}.tsx`, join(candidate, "index.ts")];
  if (candidate.endsWith(".js")) paths.push(candidate.slice(0, -3) + ".ts", candidate.slice(0, -3) + ".tsx");
  for (const path of paths) {
    if (sources.has(path)) return path;
  }
  return undefined;
}

function reachableModules(
  roots: string[],
  sources: Map<string, string>,
): Set<string> {
  const visited = new Set<string>();
  const pending = [...roots];
  while (pending.length > 0) {
    const file = pending.pop()!;
    if (visited.has(file)) continue;
    visited.add(file);
    const source = sources.get(file);
    if (source === undefined) continue;
    for (const specifier of importSpecifiers(source)) {
      const dependency = resolveLocalImport(file, specifier, sources);
      if (dependency !== undefined && !visited.has(dependency)) pending.push(dependency);
    }
  }
  return visited;
}

describe("operations fixture boundary", () => {
  test("fixture modules are imported only by seed and tests", () => {
    const sources = new Map(sourceFiles(SRC).map((file) => [file, readFileSync(file, "utf8")]));
    const importers = [...sources].flatMap(([file, source]) => {
      const importsFixture = importSpecifiers(source).some((specifier) => {
        const target = resolveLocalImport(file, specifier, sources);
        return target !== undefined && FIXTURE_MODULES.has(target);
      });
      return importsFixture ? [file] : [];
    });
    const runtimeImporters = importers.filter((file) => {
      const relativePath = relative(SRC, file).split("\\").join("/");
      return relativePath !== "db/seed/index.ts" && !relativePath.endsWith(".test.ts");
    });
    expect(runtimeImporters).toEqual([]);
  });

  test("request import graph excludes fixtures and owner-write through imports and re-exports", () => {
    const sources = new Map(sourceFiles(SRC).map((file) => [file, readFileSync(file, "utf8")]));
    const reachable = reachableModules(
      [resolve(SRC, "app.ts"), resolve(SRC, "modules/operations/handlers.ts")],
      sources,
    );
    expect([...reachable].filter((file) => PRIVILEGED_MODULES.has(file))).toEqual([]);
  });

  test("the graph walk detects a fixture reached through a barrel re-export", () => {
    const root = resolve("/virtual/api/src");
    const sources = new Map([
      [resolve(root, "app.ts"), 'import "./modules/operations/handlers.ts";'],
      [resolve(root, "modules/operations/handlers.ts"), 'export * from "./barrel.ts";'],
      [resolve(root, "modules/operations/barrel.ts"), 'export { resetOperationsFixtures } from "./fixture-store.ts";'],
      [resolve(root, "modules/operations/fixture-store.ts"), 'export { ownerTx } from "../../tenant/owner-write.ts";'],
      [resolve(root, "tenant/owner-write.ts"), "export function ownerTx() {}"],
    ]);
    const reachable = reachableModules([resolve(root, "app.ts")], sources);
    expect(reachable.has(resolve(root, "modules/operations/fixture-store.ts"))).toBe(true);
    expect(reachable.has(resolve(root, "tenant/owner-write.ts"))).toBe(true);
  });
});
