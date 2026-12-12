// M1-1 directorio: RLS and integrity against a real Postgres. Runs only when TEST_DATABASE_URL is
// set and migrations are applied (db/migrations/0003_m1_directorio_e0.sql). Without it: skipped.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "./owner-write.ts";
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import {
  coefficientVersions,
  managementCompanies,
  persons,
  unitMemberships,
  units,
} from "../db/schema.ts";
import { withTenantContext } from "./rls.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M1 directorio RLS (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const unitA = crypto.randomUUID();
  const unitB = crypto.randomUUID();
  const personA = crypto.randomUUID();
  const personB = crypto.randomUUID();
  const userA = `m1-a-${crypto.randomUUID()}`;

  const ctxA = { userId: userA, copropertyId: coA, managementCompanyId: mcId };

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "M1 test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B", countryCode: "CO" },
    ]);
    for (const row of [
      { id: unitA, copropertyId: coA, countryCode: "CO", unitCode: "101", unitType: "apartamento", kindCode: "apartamento" },
      { id: unitB, copropertyId: coB, countryCode: "CO", unitCode: "101", unitType: "apartamento", kindCode: "apartamento" },
    ]) {
      await ownerTx(row.copropertyId, (tx) => tx.insert(units).values(row));
    }
    for (const row of [
      { id: personA, copropertyId: coA, countryCode: "CO", documentType: "CC", documentNumber: "1", fullName: "A" },
      { id: personB, copropertyId: coB, countryCode: "CO", documentType: "CC", documentNumber: "1", fullName: "B" },
    ]) {
      await ownerTx(row.copropertyId, (tx) => tx.insert(persons).values(row));
    }
  });

  afterAll(async () => {
    await db.delete(managementCompanies).where(sql`id = ${mcId}`);
  });

  test("T-1: context A cannot read units of coproperty B", async () => {
    const rows = await withTenantContext(ctxA, (tx) =>
      tx.select({ id: units.id }).from(units),
    );
    expect(rows.map((r) => r.id)).toEqual([unitA]);
  });

  test("T-1: context A cannot insert a unit into coproperty B", async () => {
    const attempt = withTenantContext(ctxA, (tx) =>
      tx.insert(units).values({
        copropertyId: coB,
        countryCode: "CO",
        unitCode: "999",
        unitType: "local", kindCode: "local",
      }),
    );
    await expect(attempt).rejects.toThrow();
  });

  test("T-1: context A cannot update a unit of coproperty B", async () => {
    const updated = await withTenantContext(ctxA, (tx) =>
      tx
        .update(units)
        .set({ floor: 9 })
        .where(sql`id = ${unitB}`)
        .returning({ id: units.id }),
    );
    expect(updated).toEqual([]);
  });

  test("T-1: context A cannot read persons of coproperty B", async () => {
    const rows = await withTenantContext(ctxA, (tx) =>
      tx.select({ id: persons.id }).from(persons),
    );
    expect(rows.map((r) => r.id)).toEqual([personA]);
  });

  test("T-1: context A cannot insert a coefficient version into coproperty B", async () => {
    const attempt = withTenantContext(ctxA, (tx) =>
      tx.insert(coefficientVersions).values({
        copropertyId: coB,
        countryCode: "CO",
        version: 1,
        validFrom: "2026-01-01",
      }),
    );
    await expect(attempt).rejects.toThrow();
  });

  test("membership cannot link a person of A to a unit of B (composite FK)", async () => {
    const attempt = withTenantContext(ctxA, (tx) =>
      tx.insert(unitMemberships).values({
        unitId: unitB,
        personId: personA,
        copropertyId: coA,
        role: "residente",
        validFrom: "2026-01-01",
      }),
    );
    await expect(attempt).rejects.toThrow();
  });

  test("RN-4: a second active copropietario on the same unit is rejected", async () => {
    await withTenantContext(ctxA, (tx) =>
      tx.insert(unitMemberships).values({
        unitId: unitA,
        personId: personA,
        copropertyId: coA,
        role: "copropietario",
        validFrom: "2026-01-01",
      }),
    );
    const second = withTenantContext(ctxA, (tx) =>
      tx.insert(unitMemberships).values({
        unitId: unitA,
        personId: personA,
        copropertyId: coA,
        role: "copropietario",
        validFrom: "2026-02-01",
      }),
    );
    await expect(second).rejects.toThrow();
  });

  test("jurisdiction_rule is read-only for the application role", async () => {
    const attempt = withTenantContext(ctxA, (tx) =>
      tx.execute(sql`insert into jurisdiction_rule (country_code, rule_key, rule_value, source_ref, valid_from)
        values ('CO', 'test', '{}'::jsonb, 'test', '2026-01-01')`),
    );
    await expect(attempt).rejects.toThrow();
  });
});
