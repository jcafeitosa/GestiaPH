// M1 directorio services against a real Postgres: tenant isolation and unique constraints.
// Runs only when TEST_DATABASE_URL is set and migrations are applied.
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { coproperties, managementCompanies } from "../../db/schema.ts";
import {
  createPerson,
  createUnit,
  DuplicateRecordError,
  importUnits,
  listPersons,
  listUnits,
  updateUnit,
} from "./service.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M1 directorio services (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const userA = `m1svc-a-${crypto.randomUUID()}`;
  const scopeA = { userId: userA, copropertyId: coA, managementCompanyId: mcId };
  const scopeB = { userId: userA, copropertyId: coB, managementCompanyId: mcId };
  const page = { limit: 50, offset: 0 };

  beforeAll(async () => {
    await db.insert(managementCompanies).values({ id: mcId, legalName: "M1 svc test" });
    await db.insert(coproperties).values([
      { id: coA, managementCompanyId: mcId, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B", countryCode: "CO" },
    ]);
  });

  afterAll(async () => {
    await db.delete(managementCompanies).where(sql`id = ${mcId}`);
  });

  const unitInput = { unitCode: "201", unitType: "apartamento", floor: 2, areaM2: "58.50" };
  const personInput = {
    documentType: "CC",
    documentNumber: "99001",
    fullName: "Ana Pérez",
    email: "ana@example.co",
    phone: null,
  };

  test("unit is created with country from the coproperty and listed only in its own tenant", async () => {
    const unit = await createUnit(scopeA, unitInput);
    expect(unit.copropertyId).toBe(coA);
    expect(unit.countryCode).toBe("CO");

    const inA = await listUnits(scopeA, page);
    expect(inA.map((u) => u.id)).toContain(unit.id);

    const inB = await listUnits(scopeB, page);
    expect(inB.map((u) => u.id)).not.toContain(unit.id);
  });

  test("same unit_code in the same coproperty is a duplicate, named by constraint", async () => {
    const err = await createUnit(scopeA, unitInput).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DuplicateRecordError);
    expect((err as DuplicateRecordError).constraint).toBe("unit_coproperty_code_unique");
  });

  test("same unit_code in another coproperty is allowed", async () => {
    const unit = await createUnit(scopeB, unitInput);
    expect(unit.copropertyId).toBe(coB);
  });

  test("person is created and listed only in its own tenant", async () => {
    const person = await createPerson(scopeA, personInput);
    expect(person.copropertyId).toBe(coA);

    const inA = await listPersons(scopeA, page);
    expect(inA.map((p) => p.id)).toContain(person.id);

    const inB = await listPersons(scopeB, page);
    expect(inB.map((p) => p.id)).not.toContain(person.id);
  });

  test("same document in the same coproperty is a duplicate", async () => {
    const err = await createPerson(scopeA, personInput).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DuplicateRecordError);
    expect((err as DuplicateRecordError).constraint).toBe("person_coproperty_document_unique");
  });

  test("unit update changes the row inside its tenant and returns null for another tenant", async () => {
    const unit = await createUnit(scopeA, { unitCode: "305", unitType: "apartamento", floor: 3, areaM2: null });

    const crossTenant = await updateUnit(scopeB, unit.id, { unitType: "local" });
    expect(crossTenant).toBeNull();

    const updated = await updateUnit(scopeA, unit.id, { unitType: "local", areaM2: "40.00" });
    expect(updated?.unitType).toBe("local");
    expect(updated?.areaM2).toBe("40.00");
    expect(updated?.countryCode).toBe("CO");
  });

  test("unit update to a code already used in the coproperty is a duplicate", async () => {
    const unit = await createUnit(scopeA, { unitCode: "306", unitType: "apartamento", floor: 3, areaM2: null });
    const err = await updateUnit(scopeA, unit.id, { unitCode: "201" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DuplicateRecordError);
    expect((err as DuplicateRecordError).constraint).toBe("unit_coproperty_code_unique");
  });

  test("import is all-or-nothing: one colliding code writes none of the batch", async () => {
    // "201" was created in an earlier test for scopeA.
    const batch = [
      { row: 2, unitCode: "710", unitType: "apartamento", floor: 7, areaM2: null },
      { row: 3, unitCode: "201", unitType: "apartamento", floor: 2, areaM2: null },
    ];
    const res = await importUnits(scopeA, batch);
    expect(res).toEqual({ ok: false, existingCodes: [{ row: 3, unitCode: "201" }] });

    const all = await listUnits(scopeA, { limit: 100, offset: 0 });
    expect(all.map((u) => u.unitCode)).not.toContain("710");
  });

  test("clean import writes every row in the tenant", async () => {
    const batch = [
      { row: 2, unitCode: "801", unitType: "apartamento", floor: 8, areaM2: "61.00" },
      { row: 3, unitCode: "802", unitType: "local", floor: null, areaM2: null },
    ];
    const res = await importUnits(scopeA, batch);
    expect(res).toEqual({ ok: true, inserted: 2 });

    const codes = (await listUnits(scopeA, { limit: 100, offset: 0 })).map((u) => u.unitCode);
    expect(codes).toEqual(expect.arrayContaining(["801", "802"]));
  });
});
