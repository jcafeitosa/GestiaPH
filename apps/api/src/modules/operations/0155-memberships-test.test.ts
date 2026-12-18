// #342: teste que falha antes da migration 0155 e passa depois
// Prova que gestiaph_app pode ler memberships depois da migration
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { db } from "../../db/client.ts";
import { sql } from "drizzle-orm";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI !== undefined || process.env.REQUIRE_DB !== undefined)) {
  throw new Error("0155-memberships-test: TEST_DATABASE_URL is required");
}

test.skipIf(!DB_TESTS)("gestiaph_app pode ler memberships depois da migration 0155 (#342)", async () => {
  // Se a migration 0155 foi aplicada, gestiaph_app deve conseguir fazer SELECT em memberships
  const rows = await db.execute(sql`SELECT user_id, coproperty_id, management_company_id, roles FROM memberships LIMIT 1`);
  expect(rows.length).toBeGreaterThanOrEqual(0);
});
