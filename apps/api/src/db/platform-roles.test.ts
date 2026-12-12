import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { Role } from "../auth/roles.ts";

const PLATFORM_ROLES = [
  Role.PLATFORM_OPERATOR,
  Role.PLATFORM_SUPPORT,
  Role.PLATFORM_FINANCE,
  Role.PLATFORM_COMPLIANCE,
];

describe("platform role grants (PLAT-15)", () => {
  test("migration 0021 allows exactly the four L0 roles", () => {
    const sql = readFileSync(new URL("../../db/migrations/0021_platform_roles.sql", import.meta.url), "utf8");
    for (const role of PLATFORM_ROLES) expect(sql).toContain(`'${role}'`);
    expect(sql.match(/'platform_\w+'/g)?.length).toBe(PLATFORM_ROLES.length);
  });

  test("migration journal registers 0021 after 0020", () => {
    const journal = JSON.parse(readFileSync(new URL("../../db/migrations/meta/_journal.json", import.meta.url), "utf8"));
    const tags = journal.entries.map((e: { tag: string }) => e.tag);
    expect(tags.indexOf("0021_platform_roles")).toBe(tags.indexOf("0020_force_rls_tenant") + 1);
  });

  test("no L0 role has a tenant policy in migration 0021", () => {
    const sql = readFileSync(new URL("../../db/migrations/0021_platform_roles.sql", import.meta.url), "utf8");
    expect(sql).not.toMatch(/CREATE POLICY/i);
  });
});
