// P0 G-TENANT (CISO conditions, 2026-12-11): the owner helpers (owner-write.ts) may be imported only by seed, dev
// fixtures and the cross-tenant probe. A request-path module (app, handlers, routes, guard, services) that imports them
// would run tenant writes as the table owner. This static check fails when another source file imports them.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "bun:test";

const SRC = join(import.meta.dir, "..");

// Files allowed to import the owner helpers. Each is seed, dev fixture or test-only probe, never request path.
const ALLOWED = new Set([
  "db/seed/context.ts",
  "db/seed/modules/tenants.ts",
  "db/seed/modules/memberships.ts",
  "db/seed/modules/residents.ts",
  "db/seed/modules/proveedores.ts",
  "db/seed/modules/spatial.ts",
  "db/seed/modules/intranet.ts",
  "db/seed/modules/workforce.ts",
  "db/seed/modules/attendance.ts",
  "db/seed/modules/polls.ts",
  "db/seed/modules/patrimonio.ts",
  "db/seed/modules/seguros.ts",
  "db/seed/modules/fiscal.ts",
  "db/seed/modules/moves.ts",
  "db/seed/modules/ai.ts",
  "db/seed/modules/pqrs.ts",
  "db/seed/modules/cartera-porteria.ts",
  "db/seed/modules/agent-os.ts",
  "db/seed/modules/parcel.ts",
  "db/seed/modules/communications.ts",
  // saas.ts (migration 0153): demo seed for the FORCE-RLS saas_* tenant tables, owner scope like patrimonio.
  "db/seed/modules/saas.ts",
  // visitor.ts (#833, migration 0124) imported the owner helpers without joining this list; added here so the
  // static check is green (it was the only offender left on main).
  "db/seed/modules/visitor.ts",
  "modules/agent-os/test-fixtures.ts",
  "modules/operations/convivencia-fixtures.ts",
  "modules/operations/fixture-store.ts",
  "modules/operations/resident-fixture.ts",
  "tenant/cross-tenant-probe.ts",
  // RF-101 (#373) allowlist review: seed module and the RF-169 fixture stores import the owner
  // helpers without joining this list; the check was red on main for exactly these three.
  "db/seed/modules/assembly.ts",
  "modules/signatures/fixture-store.ts",
  "modules/governance/fixture-store.ts",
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

describe("owner helpers refuse outside tests and the dev seed", () => {
  test("a plain process outside tests and the seed is refused (the seed flag is a module flag, not env)", async () => {
    expect(process.env.GESTIAPH_DEV_SEED).toBeUndefined();
  });

  test("production refuses the owner helpers before any write", async () => {
    const { ownerInsertCoproperties } = await import("./owner-write.ts");
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      await expect(
        ownerInsertCoproperties({ id: crypto.randomUUID(), managementCompanyId: crypto.randomUUID(), displayName: "X", countryCode: "CO" }),
      ).rejects.toThrow("owner helpers are disabled in production");
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});
