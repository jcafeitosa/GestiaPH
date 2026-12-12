// M36 consumption guards in Postgres: the schema itself must refuse what the domain relies on.
// Covers the subject pair CHECK, the subject-immutability trigger, the catalog facts behind RLS and
// single use, and a rolled-back mutation that removes the UNIQUE and shows the database would accept a second use.
import { describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { ownerTx } from "../../tenant/owner-write.ts";
import { DEV_COPROPERTY_A, DEV_MANAGEMENT_COMPANY_ID } from "../../tenant/dev-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI || process.env.REQUIRE_DB)) {
  throw new Error("consumption-guards.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}

/** drizzle wraps driver errors ("Failed query: ..."); the Postgres message is on the cause. */
async function errorText(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause;
    return `${(error as Error).message} ${cause?.message ?? ""}`;
  }
  return "no error";
}

async function seedApprovalWithConsumption(): Promise<string> {
  const id = `guard-${crypto.randomUUID()}`;
  await ownerTx(DEV_COPROPERTY_A, async (tx) => {
    await tx.execute(sql`
      insert into approval (id, coproperty_id, title, quorum, votes_required, status, module_ref, subject_type, subject_id)
      values (${id}, ${DEV_COPROPERTY_A}::uuid, 'Guard', 'double', 2, 'approved', 'M36', 'document_asset', ${id})`);
    await tx.execute(sql`
      insert into approval_consumption (coproperty_id, approval_id, subject_type, subject_id, consumed_by)
      values (${DEV_COPROPERTY_A}::uuid, ${id}, 'document_asset', ${id}, ${DEV_MANAGEMENT_COMPANY_ID})`);
  });
  return id;
}

describe.skipIf(!DB_TESTS)("M36 consumption guards in Postgres", () => {
  test("the subject pair CHECK refuses a type without an id, and an id without a type", async () => {
    const pairA = await errorText(() =>
      ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx.execute(sql`
          insert into approval (id, coproperty_id, title, quorum, votes_required, status, module_ref, subject_type, subject_id)
          values (${`guard-${crypto.randomUUID()}`}, ${DEV_COPROPERTY_A}::uuid, 'Par', 'double', 2, 'approved', 'M36', 'document_asset', null)`),
      ),
    );
    expect(pairA).toMatch(/approval_subject_pair_check/);

    const pairB = await errorText(() =>
      ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx.execute(sql`
          insert into approval (id, coproperty_id, title, quorum, votes_required, status, module_ref, subject_type, subject_id)
          values (${`guard-${crypto.randomUUID()}`}, ${DEV_COPROPERTY_A}::uuid, 'Par', 'double', 2, 'approved', 'M36', null, 'doc-1')`),
      ),
    );
    expect(pairB).toMatch(/approval_subject_pair_check/);
  });

  test("the subject of an approval cannot be re-pointed once set, but its status can change", async () => {
    const id = await seedApprovalWithConsumption();
    const repointed = await errorText(() =>
      ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx.execute(sql`update approval set subject_id = 'another-act' where id = ${id}`),
      ),
    );
    expect(repointed).toMatch(/approval subject is immutable once set/);

    const statusChanged = await errorText(() =>
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`update approval set status = 'rejected' where id = ${id}`)),
    );
    expect(statusChanged).toBe("no error");
  });

  test("the catalog keeps RLS forced on consumption, the append-only policy, and the single-use UNIQUE", async () => {
    const [table] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute<{ forced: boolean; enabled: boolean }>(sql`
        select relforcerowsecurity as forced, relrowsecurity as enabled
          from pg_class where relname = 'approval_consumption'`),
    );
    expect(table?.forced).toBe(true);
    expect(table?.enabled).toBe(true);

    const [policy] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute<{ n: number }>(sql`
        select count(*)::int as n from pg_policies
         where tablename = 'approval_consumption' and policyname = 'approval_consumption_tenant_isolation'`),
    );
    expect(policy?.n).toBe(1);

    const [unique] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute<{ n: number }>(sql`
        select count(*)::int as n from pg_constraint
         where conname = 'approval_consumption_approval_unique' and contype = 'u'`),
    );
    expect(unique?.n).toBe(1);
  });

  test("with the UNIQUE removed, the database would accept a second use of one approval (mutation, rolled back)", async () => {
    const id = await seedApprovalWithConsumption();
    const sentinel = new Error("rollback the mutation");
    let secondRowAccepted = false;
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.execute(sql`alter table approval_consumption drop constraint approval_consumption_approval_unique`);
      await tx.execute(sql`
        insert into approval_consumption (coproperty_id, approval_id, subject_type, subject_id, consumed_by)
        values (${DEV_COPROPERTY_A}::uuid, ${id}, 'document_asset', ${id}, ${DEV_MANAGEMENT_COMPANY_ID})`);
      secondRowAccepted = true;
      throw sentinel;
    }).catch((error: unknown) => {
      if (error !== sentinel && !(error instanceof Error && error.cause === sentinel)) throw error;
    });
    expect(secondRowAccepted).toBe(true);

    // The rollback restored the constraint: the guard is in the schema, not in this test's transaction.
    const [unique] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute<{ n: number }>(sql`
        select count(*)::int as n from pg_constraint
         where conname = 'approval_consumption_approval_unique' and contype = 'u'`),
    );
    expect(unique?.n).toBe(1);
  });
});
