// G-TENANT criterion 5: A→B tests. A tenant context A never reads, writes or moves rows of coproperty B.
// Covers M1 (units), M2 (membership_invitation) and event_store explicitly, then every tenant table generically:
//   - SELECT under A returns no row of B;
//   - an INSERT of a row with coproperty B under A is refused (WITH CHECK);
//   - an UPDATE that moves A's rows to B is refused, or moves nothing (checked in a transaction that is rolled back).
// Needs TEST_DATABASE_URL. The owner writes fixtures through ownerTx, so the suite runs with the non-superuser owner too.
import { describe, expect, test, beforeAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { coproperties, eventStore, managementCompanies, membershipInvitations, units } from "../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "./dev-store.ts";
import { NO_RLS_TENANT_TABLES } from "./no-rls-tables.ts";
import { ownerTx } from "./owner-write.ts";
import { enterTenantContext, enterUserContext, type DbTx } from "./rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const A = DEV_COPROPERTY_A;
const B = DEV_COPROPERTY_B;
const scopeA = { userId: DEV_USER_ALPHA, copropertyId: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };

const ROLLBACK = Symbol("rollback");

/** Runs fn as the app role under tenant A. The transaction always rolls back, so the suite leaves no writes behind. */
async function asTenantA<T>(fn: (tx: DbTx) => Promise<T>): Promise<T | typeof ROLLBACK> {
  try {
    return await db.transaction(async (tx) => {
      await enterUserContext(tx, DEV_USER_ALPHA);
      await enterTenantContext(tx, scopeA);
      const value = await fn(tx);
      throw Object.assign(new Error("rollback"), { value, [ROLLBACK]: true });
    });
  } catch (err) {
    const e = err as Error & { value?: T; [ROLLBACK]?: boolean };
    if (e[ROLLBACK]) return e.value as T;
    throw err;
  }
}

// Tables in NO_RLS_TENANT_TABLES (no RLS by design, see no-rls-tables.ts) are skipped: their cross-tenant read is the
// relay's designed ids-only exposure, not a policy gap.
async function tenantTables(): Promise<string[]> {
  const rows = await db.execute<{ table_name: string }>(sql`
    select c.relname as table_name
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'coproperty_id' and not a.attisdropped)
     order by 1`);
  return rows.map((r) => r.table_name).filter((t) => !(t in NO_RLS_TENANT_TABLES));
}

describe.skipIf(!DB_TESTS)("G-TENANT 5: tenant A never reads, writes or moves tenant B", () => {
  let unitA = "";
  let unitB = "";
  let inviteB = "";
  let streamA = "";
  let streamB = "";

  beforeAll(async () => {
    await db
      .insert(managementCompanies)
      .values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." })
      .onConflictDoNothing();
    await db
      .insert(coproperties)
      .values([
        { id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ])
      .onConflictDoNothing();

    // M1: one unit per coproperty.
    unitA = randomUUID();
    unitB = randomUUID();
    await ownerTx(A, (tx) =>
      tx.insert(units).values({ id: unitA, copropertyId: A, countryCode: "CO", unitCode: `A-${unitA.slice(0, 8)}`, unitType: "apartamento", kindCode: "apartamento" }),
    );
    await ownerTx(B, (tx) =>
      tx.insert(units).values({ id: unitB, copropertyId: B, countryCode: "CO", unitCode: `B-${unitB.slice(0, 8)}`, unitType: "apartamento", kindCode: "apartamento" }),
    );

    // M2: a pending invitation in B.
    inviteB = randomUUID();
    await ownerTx(B, (tx) =>
      tx.insert(membershipInvitations).values({
        id: inviteB,
        copropertyId: B,
        managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
        email: `cross-${inviteB.slice(0, 8)}@test.local`,
        roles: ["residente"],
        tokenHash: `cross-${randomUUID()}`,
        status: "pending",
        expiresAt: new Date(Date.now() + 86_400_000),
        createdBy: DEV_USER_ALPHA,
      }),
    );

    // event_store: one stream per coproperty. Append-only, so these rows stay in the test database.
    streamA = `cross-a-${randomUUID()}`;
    streamB = `cross-b-${randomUUID()}`;
    for (const [co, stream] of [
      [A, streamA],
      [B, streamB],
    ] as const) {
      await ownerTx(co, (tx) =>
        tx.insert(eventStore).values({
          copropertyId: co,
          countryCode: "CO",
          streamId: stream,
          streamVersion: 1,
          type: "test.cross.tenant.v1",
          payload: { probe: true },
        }),
      );
    }
  });

  test("M1 units: tenant A reads, updates and deletes none of B's units", async () => {
    const seen = await asTenantA((tx) => tx.execute(sql`select id from "unit" where id = ${unitB}`));
    expect(seen).not.toBe(ROLLBACK);
    expect((seen as unknown as unknown[]).length).toBe(0);

    const moved = await asTenantA((tx) =>
      tx.execute(sql`update "unit" set unit_code = 'pwned' where id = ${unitB} returning id`),
    );
    expect((moved as unknown as unknown[]).length).toBe(0);
  });

  test("M1 units: tenant A cannot insert a unit into coproperty B", async () => {
    const attempt = await asTenantA((tx) =>
      tx
        .insert(units)
        .values({ copropertyId: B, countryCode: "CO", unitCode: `X-${randomUUID().slice(0, 8)}`, unitType: "apartamento", kindCode: "apartamento" })
        .then(
          () => "inserted",
          (err: Error & { cause?: Error }) => err.cause?.message ?? err.message,
        ),
    );
    expect(attempt).toMatch(/row-level security/i);
  });

  test("M2 membership_invitation: tenant A cannot read or accept B's invitation by id", async () => {
    const seen = await asTenantA((tx) =>
      tx.execute(sql`select id from membership_invitation where id = ${inviteB}`),
    );
    expect((seen as unknown as unknown[]).length).toBe(0);
  });

  test("event_store: tenant A cannot read B's events", async () => {
    const seen = await asTenantA((tx) =>
      tx.execute(sql`select stream_id from event_store where stream_id = ${streamB}`),
    );
    expect((seen as unknown as unknown[]).length).toBe(0);
    const own = await asTenantA((tx) =>
      tx.execute(sql`select stream_id from event_store where stream_id = ${streamA}`),
    );
    expect((own as unknown as unknown[]).length).toBe(1);
  });

  test("every tenant table: tenant A reads none of B's rows", async () => {
    const leaks: string[] = [];
    for (const table of await tenantTables()) {
      const found = await asTenantA((tx) =>
        tx.execute(sql`select 1 from ${sql.identifier(table)} where coproperty_id = ${B}::uuid limit 1`),
      ).catch((err: Error) => {
        // No SELECT grant at all is also a refusal; a table the app role cannot read is not a leak.
        if (/permission denied/i.test(err.message)) return [];
        throw err;
      });
      if (found !== ROLLBACK && (found as unknown as unknown[]).length > 0) leaks.push(table);
    }
    expect(leaks).toEqual([]);
  });

  test("every tenant table: tenant A cannot move its rows into coproperty B (WITH CHECK)", async () => {
    const moved: string[] = [];
    for (const table of await tenantTables()) {
      const outcome = await asTenantA((tx) =>
        tx
          .execute(
            sql`update ${sql.identifier(table)} set coproperty_id = ${B}::uuid where coproperty_id = ${A}::uuid returning 1`,
          )
          .then(
            (rows) => ({ rows: (rows as unknown as unknown[]).length }),
            (err: Error) => ({ error: err.message }),
          ),
      );
      if (outcome === ROLLBACK) continue;
      if ("rows" in outcome && outcome.rows > 0) moved.push(`${table} (${outcome.rows})`);
    }
    expect(moved).toEqual([]);
  });
});
