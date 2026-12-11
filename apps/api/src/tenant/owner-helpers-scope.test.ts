// P0 G-TENANT (CISO conditions, 2026-12-11): the owner helpers (owner-write.ts) may be imported only by seed, dev
// fixtures and the cross-tenant probe. A request-path module (app, handlers, routes, guard, services) that imports them
// would run tenant writes as the table owner. This static check fails when another source file imports them.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "bun:test";

const SRC = join(import.meta.dir, "..");

// Files allowed to import the owner helpers. Each is seed, dev fixture or test-only probe, never request path.
const ALLOWED = new Set([
  "db/seed.ts",
  "modules/operations/store.ts",
  "modules/operations/resident-fixture.ts",
  "tenant/cross-tenant-probe.ts",
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return name.endsWith(".ts") && !name.endsWith(".test.ts") ? [full] : [];
  });
}

describe("owner helpers stay out of the request path", () => {
  test("only seed, dev fixtures and the probe import owner-write", () => {
    const importers = sourceFiles(SRC)
      .filter((file) => /from\s+["'][^"']*owner-write(\.ts)?["']/.test(readFileSync(file, "utf8")))
      .map((file) => relative(SRC, file).split("\\").join("/"));
    const offenders = importers.filter((file) => !ALLOWED.has(file));
    expect(offenders).toEqual([]);
  });

  test("the allow-list has no stale entries", () => {
    const importers = new Set(
      sourceFiles(SRC)
        .filter((file) => /from\s+["'][^"']*owner-write(\.ts)?["']/.test(readFileSync(file, "utf8")))
        .map((file) => relative(SRC, file).split("\\").join("/")),
    );
    expect([...ALLOWED].filter((file) => !importers.has(file))).toEqual([]);
  });
});
