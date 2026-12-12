// M67 / ADR-029 S1: space_node tenant isolation against a real Postgres. Runs only when TEST_DATABASE_URL
// is set and migrations are applied (db/migrations/0034_space_node.sql). Without it: skipped.
import { describe, expect, test, beforeAll } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { spaceNodes, units } from "../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "./owner-write.ts";
import { withTenantContext } from "./rls.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M67 space_node RLS (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const torreA = crypto.randomUUID();
  const torreB = crypto.randomUUID();
  const userA = `m67-a-${crypto.randomUUID()}`;
  const ctxA = { userId: userA, copropertyId: coA, managementCompanyId: mcId };

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "M67 test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B", countryCode: "CO" },
    ]);
    await ownerTx(coA, (tx) =>
      tx.insert(spaceNodes).values({ id: torreA, copropertyId: coA, kind: "torre", code: "T1", name: "Torre 1", depth: 1 }),
    );
    await ownerTx(coB, (tx) =>
      tx.insert(spaceNodes).values({ id: torreB, copropertyId: coB, kind: "torre", code: "T1", name: "Torre 1", depth: 1 }),
    );
  });

  test("tenant A sees only its own nodes", async () => {
    const rows = await withTenantContext(ctxA, (tx) => tx.select({ id: spaceNodes.id }).from(spaceNodes));
    const ids = rows.map((r) => r.id);
    expect(ids).toContain(torreA);
    expect(ids).not.toContain(torreB);
  });

  test("tenant A cannot attach a child under tenant B's node (composite FK)", async () => {
    const attempt = withTenantContext(ctxA, (tx) =>
      tx.insert(spaceNodes).values({
        copropertyId: coA,
        parentId: torreB,
        kind: "piso",
        code: "1",
        name: "Piso 1",
        depth: 2,
      }),
    );
    await expect(attempt).rejects.toThrow();
  });

  test("tenant A cannot place a unit on tenant B's node (unit_node_coproperty_fk)", async () => {
    const attempt = withTenantContext(ctxA, (tx) =>
      tx.insert(units).values({
        copropertyId: coA,
        countryCode: "CO",
        unitCode: "X1",
        unitType: "apartamento", kindCode: "apartamento",
        nodeId: torreB,
      }),
    );
    await expect(attempt).rejects.toThrow();
  });

  test("space_node has FORCE row level security", async () => {
    const rows = await db.execute<{ forced: boolean }>(sql`
      select c.relforcerowsecurity as forced from pg_class c where c.relname = 'space_node'`);
    expect(rows[0]?.forced).toBe(true);
  });
});
