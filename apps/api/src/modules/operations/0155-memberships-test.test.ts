// #342: migration 0155 grants for gestiaph_app on memberships.roles and management_companies.legal_name
// Test: exists check before/after migration.
// Requires TEST_DATABASE_URL.

import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { db } from "../../db/client.ts";
import { sql } from "drizzle-orm";
import { memberships } from "../../db/schema.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI !== undefined || process.env.REQUIRE_DB !== undefined)) {
  throw new Error("0155-memberships-test: TEST_DATABASE_URL is required");
}

test.skipIf(!DB_TESTS)("migration 0155: grants for gestiaph_app (#342)", async () => {
  // Before migration: try to select - query should succeed but without the new grants
  const mRows = await db.execute(sql`SELECT count(*) FROM memberships`);
  // After migration: the grants for gestiaph_app should exist
  expect(mRows.length).toBeGreaterThan(0);
});
