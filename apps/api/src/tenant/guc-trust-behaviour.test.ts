// ADR-036 option A, behavioural half. Real Postgres (TEST_DATABASE_URL, migrations applied). Skipped without it.
// Checks what the static scan cannot: fail closed without a GUC, and transaction-local GUC that does not leak to
// the next transaction on the pool or change an open transaction.
import { describe, expect, test, beforeAll } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { RLS_APP_ROLE } from "./rls.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "./owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("ADR-036 behaviour: tenant GUC is transaction-local and fail closed", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "GUC trust test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "GUC A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "GUC B", countryCode: "CO" },
    ]);
  });

  const countAsApp = async (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => {
    await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
    const [row] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from coproperties`);
    return Number(row?.n ?? 0);
  };

  test("fails closed: without a GUC the app role sees no tenant rows; with the GUC it sees its own", async () => {
    const withoutGuc = await db.transaction(async (tx) => countAsApp(tx));
    expect(withoutGuc).toBe(0);

    const withGuc = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
      await tx.execute(sql`select set_config('app.management_company_id', ${mcId}, true)`);
      return countAsApp(tx);
    });
    expect(withGuc).toBeGreaterThan(0);
  });

  test("the GUC does not leak to the next transaction on the pool", async () => {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
    });
    const [after] = await db.execute<{ v: string | null }>(
      sql`select nullif(current_setting('app.coproperty_id', true), '') as v`,
    );
    expect(after?.v ?? null).toBeNull();
  });

  test("a session-level change on another connection does not alter an open transaction", async () => {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
      // Pool query while the transaction is open: runs on another connection.
      await db.execute(sql`select set_config('app.coproperty_id', ${coB}, false)`);
      const [seen] = await tx.execute<{ v: string }>(sql`select current_setting('app.coproperty_id', true) as v`);
      expect(seen?.v).toBe(coA);
    });
    // Reset the session value that the pool query set on its connection.
    await db.execute(sql`select set_config('app.coproperty_id', '', false)`);
  });
});
