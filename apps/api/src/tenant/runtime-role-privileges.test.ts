// The runtime role keeps only the privileges the API uses on the tenancy anchor tables (migration 0082).
import { describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

async function has(table: string, privilege: string): Promise<boolean> {
  const rows = await db.execute(sql`select has_table_privilege('gestiaph_app', ${table}, ${privilege}) as ok`);
  return (rows[0] as { ok: boolean }).ok;
}

describe.skipIf(!enabled)("gestiaph_app privileges on tenancy tables", () => {
  test("cannot create or delete coproperties or management companies", async () => {
    for (const table of ["coproperties", "management_companies"]) {
      expect(await has(table, "INSERT")).toBe(false);
      expect(await has(table, "DELETE")).toBe(false);
      expect(await has(table, "SELECT")).toBe(true);
    }
  });

  test("cannot update management companies", async () => {
    expect(await has("management_companies", "UPDATE")).toBe(false);
  });

  test("memberships: read and insert only", async () => {
    expect(await has("memberships", "SELECT")).toBe(true);
    expect(await has("memberships", "INSERT")).toBe(true);
    expect(await has("memberships", "UPDATE")).toBe(false);
    expect(await has("memberships", "DELETE")).toBe(false);
  });

  test("memberships: SELECT ... FOR SHARE is refused to gestiaph_app (the lock goes through vendor_lock_opener_memberships)", async () => {
    const error = await db
      .transaction(async (tx) => {
        await tx.execute(sql`set local role gestiaph_app`);
        await tx.execute(sql`select 1 from memberships for share`);
      })
      .then(
        () => "selected",
        (err) =>
          String(err instanceof Error ? err.message : err) +
          " " +
          String((err as { cause?: { message?: string } }).cause?.message ?? ""),
      );
    expect(error).toMatch(/permission denied for table memberships/);
  });
});
