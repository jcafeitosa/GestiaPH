// M1 directorio services against a real Postgres: tenant isolation and unique constraints.
// Runs only when TEST_DATABASE_URL is set and migrations are applied.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "../../tenant/owner-write.ts";
import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { and, eq } from "drizzle-orm";
import {
  coefficientValues,
  coefficientVersions,
  memberships,
  persons,
  unitMemberships,
} from "../../db/schema.ts";
import {
  AreaOutOfRangeError,
  createCoefficientVersion,
  createPerson,
  createUnit,
  DuplicateRecordError,
  getCurrentCoefficients,
  importUnits,
  listPersons,
  listUnits,
  publishCoefficientVersion,
  updateUnit,
  VersionAlreadyPublishedError,
  VersionOrderError,
  CoefficientSumError,
  findCoefficientValuesProblem,
} from "./service.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

// Pure draft rules (RN-2, D-M1-1, D-M1-2): no database, so these run everywhere.
describe("findCoefficientValuesProblem (pure)", () => {
  test("a negative value is refused, even when the sum would be 100 (T-10 negative)", () => {
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "-1" }, { unitId: "b", value: "101" }])).toEqual({
      code: "coefficient_negative",
      unitIds: ["a"],
    });
  });

  test("a negative value is refused when the other value makes the sum 100 (no integer-part sign loss)", () => {
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "100.5" }, { unitId: "b", value: "-1.5" }])).toEqual({
      code: "coefficient_negative",
      unitIds: ["b"],
    });
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "99.5" }, { unitId: "b", value: "-0.5" }])).toEqual({
      code: "coefficient_negative",
      unitIds: ["b"],
    });
  });

  test("a leading space does not hide the sign: ' -1' and ' -0.5' are refused before any sum", () => {
    expect(findCoefficientValuesProblem([{ unitId: "a", value: " -1" }, { unitId: "b", value: "101" }])).toEqual({
      code: "coefficient_negative",
      unitIds: ["a"],
    });
    expect(findCoefficientValuesProblem([{ unitId: "a", value: " -0.5" }, { unitId: "b", value: "100.5" }])).toEqual({
      code: "coefficient_negative",
      unitIds: ["a"],
    });
  });

  test("a signed zero is refused as negative, not as zero: '-0' (T-10, RN-2)", () => {
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "-0" }, { unitId: "b", value: "100" }])).toEqual({
      code: "coefficient_negative",
      unitIds: ["a"],
    });
  });

  test("a value that is not a plain decimal is refused as format, not summed: '+5', '100.-5', '0x10', '1 0', 7 decimals", () => {
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "+5" }, { unitId: "b", value: "95" }])).toEqual({
      code: "coefficient_format_invalid",
      unitIds: ["a"],
    });
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "100.-5" }, { unitId: "b", value: "0.05" }])).toEqual({
      code: "coefficient_format_invalid",
      unitIds: ["a"],
    });
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "0x10" }, { unitId: "b", value: "84" }])).toEqual({
      code: "coefficient_format_invalid",
      unitIds: ["a"],
    });
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "1 0" }, { unitId: "b", value: "99" }])).toEqual({
      code: "coefficient_format_invalid",
      unitIds: ["a"],
    });
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "60" }, { unitId: "b", value: "40.0000001" }])).toEqual({
      code: "coefficient_format_invalid",
      unitIds: ["b"],
    });
  });

  test("a zero value is refused (T-10, D-M1-2 a)", () => {
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "0" }, { unitId: "b", value: "100" }])).toEqual({
      code: "coefficient_zero",
      unitIds: ["a"],
    });
  });

  test("a sum other than exactly 100 is refused, and exactly 100 passes (T-11, D-M1-1)", () => {
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "60" }, { unitId: "b", value: "39.999999" }])).toEqual({
      code: "coefficient_sum",
      sum: "99.999999",
    });
    expect(findCoefficientValuesProblem([{ unitId: "a", value: "60" }, { unitId: "b", value: "40.000000" }])).toBeNull();
  });
});

// Drizzle wraps driver errors ("Failed query: ..."); the Postgres message is in the cause chain.
async function errorChain(run: () => PromiseLike<unknown>): Promise<string> {
  try {
    await run();
    return "";
  } catch (err) {
    let msg = "";
    for (let e: unknown = err; e instanceof Error; e = e.cause) msg += `${e.message} `;
    return msg;
  }
}

describe.skipIf(!enabled)("M1 directorio services (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const userA = `m1svc-a-${crypto.randomUUID()}`;
  const scopeA = { userId: userA, copropertyId: coA, managementCompanyId: mcId };
  const scopeB = { userId: userA, copropertyId: coB, managementCompanyId: mcId };
  const page = { limit: 50, offset: 0 };

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "M1 svc test" });
    await ownerInsertCoproperties([
      { id: coA, managementCompanyId: mcId, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B", countryCode: "CO" },
    ]);
    // Memberships name the company only under an ACTIVE link (migration 0085, which binds the owner too).
    await ownerLinkActive(coA, mcId);
    await ownerLinkActive(coB, mcId);
  });

  afterAll(async () => {
    // Not deleted: published coefficient versions cannot be deleted (RN-3 trigger), and the delete
    // would cascade to them. Ids are random per run, so leftover fixtures do not collide.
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

  test("import upserts an existing code and inserts the new ones (#355)", async () => {
    // "201" was created in an earlier test for scopeA: re-importing it updates in place.
    const batch = [
      { row: 2, unitCode: "710", unitType: "apartamento", floor: 7, areaM2: null },
      { row: 3, unitCode: "201", unitType: "apartamento", floor: 2, areaM2: null },
    ];
    const res = await importUnits(scopeA, batch);
    expect(res).toMatchObject({ ok: true, dryRun: false, inserted: 1, updated: 1, failed: [] });

    const codes = (await listUnits(scopeA, { limit: 100, offset: 0 })).map((u) => u.unitCode);
    expect(codes).toContain("710");
    expect(codes.filter((c) => c === "201")).toHaveLength(1);
  });

  test("re-importing the same file is idempotent: no duplicates, all updated (#355)", async () => {
    const tag = crypto.randomUUID().slice(0, 8);
    const batch = [
      { row: 2, unitCode: `re-${tag}-1`, unitType: "apartamento", floor: 1, areaM2: "40.00" },
      { row: 3, unitCode: `re-${tag}-2`, unitType: "local", floor: null, areaM2: null },
    ];
    const first = await importUnits(scopeA, batch);
    expect(first).toMatchObject({ ok: true, inserted: 2, updated: 0, failed: [] });

    const second = await importUnits(scopeA, batch);
    expect(second).toMatchObject({ ok: true, inserted: 0, updated: 2, failed: [] });

    const codes = (await listUnits(scopeA, { limit: 500, offset: 0 })).map((u) => u.unitCode);
    expect(codes.filter((c) => c === `re-${tag}-1`)).toHaveLength(1);
    expect(codes.filter((c) => c === `re-${tag}-2`)).toHaveLength(1);
  });

  test("an invalid line is reported in failed and does not abort the import (#355)", async () => {
    const tag = crypto.randomUUID().slice(0, 8);
    const res = await importUnits(scopeA, [
      { row: 2, unitCode: `bad-${tag}`, unitType: "apartamento", floor: 1, areaM2: "1000000000.00" },
      { row: 3, unitCode: `ok-${tag}`, unitType: "local", floor: null, areaM2: null },
    ]);
    expect(res).toMatchObject({
      ok: true,
      inserted: 1,
      updated: 0,
      failed: [{ line: 2, reason: "area_m2 out of range" }],
    });

    const codes = (await listUnits(scopeA, { limit: 500, offset: 0 })).map((u) => u.unitCode);
    expect(codes).toContain(`ok-${tag}`);
    expect(codes).not.toContain(`bad-${tag}`);
  });

  test("re-importing a coefficient file reuses the identical latest version (#355)", async () => {
    const tag = crypto.randomUUID().slice(0, 8);
    const batch = [
      { row: 2, unitCode: `cf-${tag}-1`, unitType: "apartamento", floor: 1, areaM2: null, coefficient: "70" },
      { row: 3, unitCode: `cf-${tag}-2`, unitType: "local", floor: null, areaM2: null, coefficient: "30" },
    ];
    const first = await importUnits(scopeA, batch, { validFrom: "2027-02-01" });
    if (!first.ok) throw new Error("first import failed");
    expect(first.coefficientVersionId).not.toBeNull();

    const second = await importUnits(scopeA, batch, { validFrom: "2027-02-01" });
    if (!second.ok) throw new Error("second import failed");
    expect(second).toMatchObject({ inserted: 0, updated: 2, failed: [] });
    expect(second.coefficientVersionId).toBe(first.coefficientVersionId);
  });

  test("a coefficient file with a rejected line imports the rest and creates no draft (#355)", async () => {
    const tag = crypto.randomUUID().slice(0, 8);
    const res = await importUnits(scopeA, [
      { row: 2, unitCode: `cfx-${tag}-1`, unitType: "apartamento", floor: 1, areaM2: null, coefficient: "70" },
      { row: 3, unitCode: `cfx-${tag}-2`, unitType: "local", floor: null, areaM2: "1000000000.00", coefficient: "30" },
    ]);
    if (!res.ok) throw new Error("import aborted on the rejected line");
    expect(res).toMatchObject({
      inserted: 1,
      updated: 0,
      failed: [{ line: 3, reason: "area_m2 out of range" }],
    });
    expect(res.coefficientVersionId).toBeNull();

    const codes = (await listUnits(scopeA, { limit: 500, offset: 0 })).map((u) => u.unitCode);
    expect(codes).toContain(`cfx-${tag}-1`);
    expect(codes).not.toContain(`cfx-${tag}-2`);
  });

  test("clean import writes every row in the tenant", async () => {
    const batch = [
      { row: 2, unitCode: "801", unitType: "apartamento", floor: 8, areaM2: "61.00" },
      { row: 3, unitCode: "802", unitType: "local", floor: null, areaM2: null },
    ];
    const res = await importUnits(scopeA, batch);
    expect(res).toMatchObject({ ok: true, dryRun: false, plan: { units: 2 } });

    const codes = (await listUnits(scopeA, { limit: 100, offset: 0 })).map((u) => u.unitCode);
    expect(codes).toEqual(expect.arrayContaining(["801", "802"]));
  });

  // #302: owners, residents and coefficients in the same all-or-nothing import.
  test("import with owner, resident and coefficients writes persons, memberships and a draft version", async () => {
    const tag = crypto.randomUUID().slice(0, 8);
    const owner = { documentType: "CC", documentNumber: `own-${tag}`, fullName: "Ana Dueña", email: null, phone: null };
    const resident = { documentType: "CE", documentNumber: `res-${tag}`, fullName: "Luis Residente", email: null, phone: null };
    const res = await importUnits(
      scopeA,
      [
        { row: 2, unitCode: `901-${tag}`, unitType: "apartamento", floor: 9, areaM2: null, owner, resident, coefficient: "60" },
        { row: 3, unitCode: `902-${tag}`, unitType: "local", floor: null, areaM2: null, owner, resident: null, coefficient: "40" },
      ],
      { validFrom: "2027-01-01" },
    );
    expect(res).toMatchObject({
      ok: true,
      dryRun: false,
      plan: { units: 2, persons: 2, memberships: 3, coefficientSum: "100.000000" },
    });
    if (!res.ok) return;
    expect(res.coefficientVersionId).not.toBeNull();

    const version = await ownerTx(coA, (tx) =>
      tx.select().from(coefficientVersions).where(eq(coefficientVersions.id, res.coefficientVersionId ?? "")),
    );
    expect(version[0]?.status).toBe("draft");
    const values = await ownerTx(coA, (tx) =>
      tx.select().from(coefficientValues).where(eq(coefficientValues.versionId, res.coefficientVersionId ?? "")),
    );
    expect(values.length).toBe(2);

    const stored = await ownerTx(coA, (tx) =>
      tx
        .select()
        .from(persons)
        .where(and(eq(persons.copropertyId, coA), eq(persons.documentNumber, owner.documentNumber))),
    );
    expect(stored.length).toBe(1);
    const links = await ownerTx(coA, (tx) =>
      tx
        .select()
        .from(unitMemberships)
        .where(
          and(
            eq(unitMemberships.copropertyId, coA),
            eq(unitMemberships.role, "copropietario"),
            eq(unitMemberships.personId, stored[0]?.id ?? ""),
          ),
        ),
    );
    expect(links.length).toBe(2);
    const residentLinks = await ownerTx(coA, (tx) =>
      tx
        .select()
        .from(unitMemberships)
        .where(and(eq(unitMemberships.copropertyId, coA), eq(unitMemberships.role, "residente"))),
    );
    expect(residentLinks.length).toBe(1);
  });

  test("dry run plans the same import and writes nothing", async () => {
    const tag = crypto.randomUUID().slice(0, 8);
    const before = await listUnits(scopeA, { limit: 500, offset: 0 });
    const res = await importUnits(
      scopeA,
      [
        {
          row: 2,
          unitCode: `dry-${tag}`,
          unitType: "apartamento",
          floor: null,
          areaM2: null,
          owner: { documentType: "CC", documentNumber: `dry-own-${tag}`, fullName: "Dry Owner", email: null, phone: null },
          resident: null,
          coefficient: null,
        },
      ],
      { dryRun: true },
    );
    expect(res).toMatchObject({ ok: true, dryRun: true, plan: { units: 1, persons: 1, memberships: 1 } });
    const after = await listUnits(scopeA, { limit: 500, offset: 0 });
    expect(after.length).toBe(before.length);
  });

  test("a coefficient set that does not sum 100 is refused before any write", async () => {
    const tag = crypto.randomUUID().slice(0, 8);
    const res = await importUnits(scopeA, [
      { row: 2, unitCode: `bad-${tag}`, unitType: "apartamento", floor: null, areaM2: null, coefficient: "99" },
    ]);
    expect(res).toMatchObject({ ok: false, code: "coefficient_sum", sum: "99.000000" });
    const codes = (await listUnits(scopeA, { limit: 500, offset: 0 })).map((u) => u.unitCode);
    expect(codes).not.toContain(`bad-${tag}`);
  });

  test("area_m2 at or above the column range is rejected before any write", async () => {
    await expect(
      createUnit(scopeA, { ...unitInput, unitCode: `A-${crypto.randomUUID()}`, areaM2: "1000000000.00" }),
    ).rejects.toBeInstanceOf(AreaOutOfRangeError);
  });

  test("memberships roles outside the RBAC catalogue are rejected by the database", async () => {
    const text = await errorChain(() =>
      ownerTx(coA, (tx) => tx.insert(memberships).values({
        userId: `m1svc-x-${crypto.randomUUID()}`,
        copropertyId: coA,
        managementCompanyId: mcId,
        roles: ["superuser"],
      })),
    );
    expect(text).toContain("memberships_roles_check");
  });

  test("memberships with an empty roles array are rejected by the database", async () => {
    const text = await errorChain(() =>
      ownerTx(coA, (tx) => tx.insert(memberships).values({
        userId: `m1svc-e-${crypto.randomUUID()}`,
        copropertyId: coA,
        managementCompanyId: mcId,
        roles: [],
      })),
    );
    expect(text).toContain("memberships_roles_check");
  });

  describe("coefficient versions", () => {
    let unitA: string;
    let unitA2: string;
    let v1: string;
    beforeAll(async () => {
      unitA = (await createUnit(scopeA, { ...unitInput, unitCode: `C-${crypto.randomUUID()}` })).id;
      unitA2 = (await createUnit(scopeA, { ...unitInput, unitCode: `C-${crypto.randomUUID()}` })).id;
    });

    test("no published version until one is published; draft is not in force", async () => {
      expect(await getCurrentCoefficients(scopeA)).toBeNull();
      const draft = await createCoefficientVersion(scopeA, {
        validFrom: "2030-01-01",
        values: [{ unitId: unitA, value: "60.000000" }, { unitId: unitA2, value: "40.000000" }],
      });
      expect(draft.ok).toBe(true);
      if (!draft.ok) return;
      v1 = draft.version.id;
      expect(draft.version.status).toBe("draft");
      expect(await getCurrentCoefficients(scopeA)).toBeNull();
    });

    test("publishing a version puts it in force", async () => {
      const row = await publishCoefficientVersion(scopeA, v1);
      expect(row?.status).toBe("published");
      const current = await getCurrentCoefficients(scopeA);
      expect(current?.version.id).toBe(v1);
      expect(current?.values.length).toBe(2);
      expect(current?.sum).toBe("100.000000");
    });

    test("concurrent drafts get distinct version numbers", async () => {
      const values = [
        { unitId: unitA, value: "50.000000" },
        { unitId: unitA2, value: "50.000000" },
      ];
      const results = await Promise.all([
        createCoefficientVersion(scopeA, { validFrom: "2032-01-01", values }),
        createCoefficientVersion(scopeA, { validFrom: "2033-01-01", values }),
      ]);
      const numbers = results.map((r) => {
        if (!r.ok) throw new Error("draft rejected");
        return r.version.version;
      });
      expect(new Set(numbers).size).toBe(2);
    });

    test("a newer version supersedes the previous one and leaves its values unchanged (RN-3)", async () => {
      const v2 = await createCoefficientVersion(scopeA, {
        validFrom: "2031-01-01",
        values: [{ unitId: unitA, value: "70.000000" }, { unitId: unitA2, value: "30.000000" }],
      });
      expect(v2.ok).toBe(true);
      if (!v2.ok) return;
      await publishCoefficientVersion(scopeA, v2.version.id);

      const current = await getCurrentCoefficients(scopeA);
      expect(current?.version.id).toBe(v2.version.id);

      const old = await ownerTx(coA, (tx) => tx
        .select({ status: coefficientVersions.status, validTo: coefficientVersions.validTo })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.id, v1)));
      expect(old[0]?.status).toBe("superseded");
      expect(old[0]?.validTo).toBe("2030-12-31");

      const oldValues = await ownerTx(coA, (tx) => tx
        .select({ unitId: coefficientValues.unitId, value: coefficientValues.value })
        .from(coefficientValues)
        .where(eq(coefficientValues.versionId, v1)));
      expect(oldValues.map((r) => r.value).sort()).toEqual(["40.000000", "60.000000"]);
    });

    test("publishing a version twice is rejected", async () => {
      await expect(publishCoefficientVersion(scopeA, v1)).rejects.toBeInstanceOf(
        VersionAlreadyPublishedError,
      );
    });

    test("a version whose validity starts before the one in force is rejected", async () => {
      const early = await createCoefficientVersion(scopeA, {
        validFrom: "2029-01-01",
        values: [{ unitId: unitA, value: "50.000000" }, { unitId: unitA2, value: "50.000000" }],
      });
      expect(early.ok).toBe(true);
      if (!early.ok) return;
      await expect(publishCoefficientVersion(scopeA, early.version.id)).rejects.toBeInstanceOf(
        VersionOrderError,
      );
    });

    test("a version with the same validity date as the one in force is rejected and changes nothing (T-16, RN-3)", async () => {
      const inForce = await getCurrentCoefficients(scopeA);
      if (!inForce) throw new Error("expected a published version");
      const same = await createCoefficientVersion(scopeA, {
        validFrom: inForce.version.validFrom,
        values: [{ unitId: unitA, value: "50.000000" }, { unitId: unitA2, value: "50.000000" }],
      });
      if (!same.ok) throw new Error("draft rejected");
      await expect(publishCoefficientVersion(scopeA, same.version.id)).rejects.toBeInstanceOf(VersionOrderError);
      const [draft] = await ownerTx(coA, (tx) => tx
        .select({ status: coefficientVersions.status })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.id, same.version.id)));
      expect(draft?.status).toBe("draft");
      expect((await getCurrentCoefficients(scopeA))?.version).toEqual(inForce.version);
    });

    test("publish rejects values whose sum is not exactly 100 % and keeps the draft (RN-2)", async () => {
      // A draft with a bad sum cannot be created any more (T-11), so the bad sum is written after creation:
      // values of a draft stay editable until it is published (RN-3 trigger).
      const off = await createCoefficientVersion(scopeA, {
        validFrom: "2037-01-01",
        values: [{ unitId: unitA, value: "60.000000" }, { unitId: unitA2, value: "40.000000" }],
      });
      expect(off.ok).toBe(true);
      if (!off.ok) return;
      await ownerTx(coA, (tx) => tx
        .update(coefficientValues)
        .set({ value: "39.999999" })
        .where(and(eq(coefficientValues.versionId, off.version.id), eq(coefficientValues.unitId, unitA2))));
      await expect(publishCoefficientVersion(scopeA, off.version.id)).rejects.toBeInstanceOf(
        CoefficientSumError,
      );
      const [row] = await ownerTx(coA, (tx) => tx
        .select({ status: coefficientVersions.status })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.id, off.version.id)));
      expect(row?.status).toBe("draft");
    });

    test("draft creation with a sum other than 100 % writes no version (T-11, RN-2, D-M1-4)", async () => {
      const countVersions = () => ownerTx(coA, (tx) => tx
        .select({ id: coefficientVersions.id })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.copropertyId, coA)));
      const before = (await countVersions()).length;
      const result = await createCoefficientVersion(scopeA, {
        validFrom: "2038-01-01",
        values: [{ unitId: unitA, value: "60.000000" }, { unitId: unitA2, value: "39.999999" }],
      });
      expect(result).toEqual({ ok: false, code: "coefficient_sum", sum: "99.999999" });
      expect((await countVersions()).length).toBe(before);
    });

    test("draft creation with a negative coefficient writes no version (T-10 negative, D-M1-2)", async () => {
      const countVersions = () => ownerTx(coA, (tx) => tx
        .select({ id: coefficientVersions.id })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.copropertyId, coA)));
      const before = (await countVersions()).length;
      const result = await createCoefficientVersion(scopeA, {
        validFrom: "2038-07-01",
        values: [{ unitId: unitA, value: "-1" }, { unitId: unitA2, value: "101" }],
      });
      expect(result).toEqual({ ok: false, code: "coefficient_negative", unitIds: [unitA] });
      expect((await countVersions()).length).toBe(before);
    });

    test("draft creation with a negative coefficient that keeps the sum at 100 writes no version (B3)", async () => {
      const countVersions = () => ownerTx(coA, (tx) => tx
        .select({ id: coefficientVersions.id })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.copropertyId, coA)));
      const before = (await countVersions()).length;
      const result = await createCoefficientVersion(scopeA, {
        validFrom: "2038-08-01",
        values: [{ unitId: unitA, value: "100.5" }, { unitId: unitA2, value: "-1.5" }],
      });
      expect(result).toEqual({ ok: false, code: "coefficient_negative", unitIds: [unitA2] });
      expect((await countVersions()).length).toBe(before);
    });

    test("draft creation with a zero coefficient writes no version (T-10 application half, service level, D-M1-2)", async () => {
      const countVersions = () => ownerTx(coA, (tx) => tx
        .select({ id: coefficientVersions.id })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.copropertyId, coA)));
      const before = (await countVersions()).length;
      const result = await createCoefficientVersion(scopeA, {
        validFrom: "2038-06-01",
        values: [{ unitId: unitA, value: "0" }, { unitId: unitA2, value: "100" }],
      });
      expect(result).toEqual({ ok: false, code: "coefficient_zero", unitIds: [unitA] });
      expect((await countVersions()).length).toBe(before);
    });

    test("concurrent publishes leave exactly one published version", async () => {
      const a = await createCoefficientVersion(scopeA, {
        validFrom: "2035-01-01",
        values: [{ unitId: unitA, value: "55.000000" }, { unitId: unitA2, value: "45.000000" }],
      });
      const b = await createCoefficientVersion(scopeA, {
        validFrom: "2036-01-01",
        values: [{ unitId: unitA, value: "45.000000" }, { unitId: unitA2, value: "55.000000" }],
      });
      expect(a.ok && b.ok).toBe(true);
      if (!a.ok || !b.ok) return;
      await Promise.allSettled([
        publishCoefficientVersion(scopeA, a.version.id),
        publishCoefficientVersion(scopeA, b.version.id),
      ]);
      const published = await ownerTx(coA, (tx) => tx
        .select({ id: coefficientVersions.id })
        .from(coefficientVersions)
        .where(
          and(
            eq(coefficientVersions.copropertyId, coA),
            eq(coefficientVersions.status, "published"),
          ),
        ));
      expect(published).toHaveLength(1);
    });

    test("published version validity end cannot be rewritten in the database (RN-3 trigger)", async () => {
      const [published] = await ownerTx(coA, (tx) => tx
        .select({ id: coefficientVersions.id })
        .from(coefficientVersions)
        .where(
          and(
            eq(coefficientVersions.copropertyId, coA),
            eq(coefficientVersions.status, "published"),
          ),
        ));
      expect(published).toBeDefined();
      if (!published) return;
      const msg = await errorChain(() =>
        ownerTx(coA, (tx) =>
          tx
            .update(coefficientVersions)
            .set({ validTo: "2099-01-01" })
            .where(eq(coefficientVersions.id, published.id)),
        ),
      );
      expect(msg).toMatch(/valid_to frozen/);
    });

    test("published values cannot be changed in the database (RN-3 trigger)", async () => {
      const updateMsg = await errorChain(() =>
        ownerTx(coA, (tx) =>
          tx
            .update(coefficientValues)
            .set({ value: "99.000000" })
            .where(eq(coefficientValues.versionId, v1)),
        ),
      );
      expect(updateMsg).toMatch(/immutable/);
      const deleteMsg = await errorChain(() =>
        ownerTx(coA, (tx) => tx.delete(coefficientVersions).where(eq(coefficientVersions.id, v1))),
      );
      expect(deleteMsg).toMatch(/cannot be deleted/);
    });

    test("units from another coproperty are reported unknown and no version is written", async () => {
      const foreign = await createUnit(scopeB, { ...unitInput, unitCode: `X-${crypto.randomUUID()}` });
      const result = await createCoefficientVersion(scopeA, {
        validFrom: "2032-01-01",
        values: [{ unitId: unitA, value: "10.000000" }, { unitId: foreign.id, value: "90.000000" }],
      });
      expect(result).toEqual({ ok: false, code: "unknown_units", unknownUnitIds: [foreign.id] });
    });

    test("versions are invisible to another tenant", async () => {
      expect(await getCurrentCoefficients(scopeB)).toBeNull();
      expect(await publishCoefficientVersion(scopeB, v1)).toBeNull();
    });
  });
});
