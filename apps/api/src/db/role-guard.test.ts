import { describe, expect, test } from "bun:test";
import {
  CURRENT_ROLE_UNSAFE_QUERY,
  assertApiDatabaseRole,
  isCurrentRoleUnsafe,
  type RoleRow,
  type RunRoleQuery,
} from "./role-guard.ts";

// Fake runner: returns the given rows and records the statement it was asked to run.
function fakeRun(rows: RoleRow[]) {
  const statements: string[] = [];
  const run: RunRoleQuery = async (statement) => {
    statements.push(statement);
    return rows;
  };
  return { run, statements };
}

describe("isCurrentRoleUnsafe", () => {
  test("queries pg_roles for the current role's superuser or BYPASSRLS flag", async () => {
    const { run, statements } = fakeRun([{ unsafe: false }]);
    await isCurrentRoleUnsafe(run);
    expect(statements).toEqual([CURRENT_ROLE_UNSAFE_QUERY]);
    expect(CURRENT_ROLE_UNSAFE_QUERY).toContain("rolsuper OR rolbypassrls");
    expect(CURRENT_ROLE_UNSAFE_QUERY).toContain("rolname = current_user");
  });

  test("a non-superuser without BYPASSRLS is safe", async () => {
    expect(await isCurrentRoleUnsafe(fakeRun([{ unsafe: false }]).run)).toBe(false);
  });

  test("a superuser or BYPASSRLS role is unsafe", async () => {
    expect(await isCurrentRoleUnsafe(fakeRun([{ unsafe: true }]).run)).toBe(true);
  });

  test("a missing or null answer is treated as unsafe (fail closed)", async () => {
    expect(await isCurrentRoleUnsafe(fakeRun([]).run)).toBe(true);
    expect(await isCurrentRoleUnsafe(fakeRun([{ unsafe: null }]).run)).toBe(true);
  });
});

describe("assertApiDatabaseRole", () => {
  test("production aborts the boot with a clear error when the role is unsafe", async () => {
    const warnings: string[] = [];
    const promise = assertApiDatabaseRole({
      run: fakeRun([{ unsafe: true }]).run,
      nodeEnv: "production",
      warn: (m) => warnings.push(m),
    });
    await expect(promise).rejects.toThrow("refusing to start");
    await expect(promise).rejects.toThrow("gestiaph_owner");
    expect(warnings).toEqual([]);
  });

  test("production boots silently when the role is safe", async () => {
    const warnings: string[] = [];
    await assertApiDatabaseRole({
      run: fakeRun([{ unsafe: false }]).run,
      nodeEnv: "production",
      warn: (m) => warnings.push(m),
    });
    expect(warnings).toEqual([]);
  });

  test("development and test only warn when the role is unsafe", async () => {
    for (const nodeEnv of ["development", "test"]) {
      const warnings: string[] = [];
      await assertApiDatabaseRole({
        run: fakeRun([{ unsafe: true }]).run,
        nodeEnv,
        warn: (m) => warnings.push(m),
      });
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain("BYPASSRLS");
    }
  });

  test("production with an unknown answer aborts (fail closed)", async () => {
    await expect(
      assertApiDatabaseRole({ run: fakeRun([]).run, nodeEnv: "production", warn: () => {} }),
    ).rejects.toThrow("refusing to start");
  });
});
