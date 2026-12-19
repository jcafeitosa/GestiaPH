// Regra C, effective state (decision #634): no policy in schema public may apply TO PUBLIC.
//
// check-migration-queue.ts (rule C) only reads the migrations of the current queue slot, so a policy that is
// created or rewritten TO public by a migration outside that scope, or by a later ALTER, is not seen there. This
// test asks the database itself: pg_policies lists the roles each policy applies to, and PUBLIC shows as "public".
//
// Skipped without TEST_DATABASE_URL (migrations applied), like the other RLS suites.
import { describe, expect, test } from "bun:test";
import { SQL } from "bun";

const DB_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!DB_URL)("regra C (effective): no public policy applies TO PUBLIC", () => {
  test("pg_policies has no policy whose roles include PUBLIC", async () => {
    const client = new SQL({ url: DB_URL as string, max: 1 });
    try {
      const rows = await client`
        select tablename, policyname, roles
          from pg_policies
         where schemaname = 'public' and 'public' = any(roles)
         order by tablename, policyname`;
      expect(rows.map((r: { tablename: string; policyname: string }) => `${r.tablename}.${r.policyname}`)).toEqual([]);
    } finally {
      await client.close();
    }
  });
});
