// M1-RN007: every unit write leaves one audit row in the same tenant transaction (compliance audit_log, hash-chained).
// Runs only when TEST_DATABASE_URL is set and migrations are applied.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "../../tenant/owner-write.ts";
import { describe, expect, test, beforeAll } from "bun:test";
import { and, eq } from "drizzle-orm";
import { auditLog, units } from "../../db/schema.ts";
import { createCoefficientVersion, createUnit, importUnits, publishCoefficientVersion, updateUnit } from "./service.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M1 directorio audit on unit writes (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const userId = `m1rn7-${crypto.randomUUID()}`;
  const scope = { userId, copropertyId: coId, managementCompanyId: mcId };
  const RUN = crypto.randomUUID().slice(0, 8);

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "M1 rn7 test" });
    await ownerInsertCoproperties([{ id: coId, managementCompanyId: mcId, displayName: "RN7", countryCode: "CO" }]);
    await ownerLinkActive(coId, mcId);
  });

  async function auditRowsFor(entityRef: string) {
    return ownerTx(coId, (tx) =>
      tx
        .select({ action: auditLog.action, actorId: auditLog.actorId, actorType: auditLog.actorType })
        .from(auditLog)
        .where(and(eq(auditLog.copropertyId, coId), eq(auditLog.entityRef, entityRef))),
    );
  }

  test("M1-RN007 createUnit writes one unit.create audit row attributed to the actor", async () => {
    const unit = await createUnit(scope, { unitCode: `R${RUN}-101`, unitType: "apartamento", floor: 1, areaM2: "60" });
    const rows = await auditRowsFor(`unit:${unit.id}`);
    expect(rows.length).toBe(1);
    expect(rows[0]?.action).toBe("unit.create");
    expect(rows[0]?.actorId).toBe(userId);
    expect(rows[0]?.actorType).toBe("user");
  });

  test("M1-RN007 updateUnit writes one unit.update audit row for the same unit", async () => {
    const unit = await createUnit(scope, { unitCode: `R${RUN}-102`, unitType: "apartamento", floor: 2, areaM2: "61" });
    await updateUnit(scope, unit.id, { floor: 3 });
    const rows = await auditRowsFor(`unit:${unit.id}`);
    expect(rows.map((r) => r.action).sort()).toEqual(["unit.create", "unit.update"]);
  });

  test("M1-RN007 createCoefficientVersion and publishCoefficientVersion each write one audit row", async () => {
    const unit = await createUnit(scope, { unitCode: `R${RUN}-201`, unitType: "apartamento", floor: 4, areaM2: "70" });
    const created = await createCoefficientVersion(scope, {
      validFrom: "2041-01-01",
      values: [{ unitId: unit.id, value: "100" }],
    });
    if (!created.ok) throw new Error("draft expected");
    const versionRef = `coefficient_version:${created.version.id}`;
    expect((await auditRowsFor(versionRef)).map((r) => r.action)).toEqual(["coefficient_version.create"]);
    const published = await publishCoefficientVersion(scope, created.version.id);
    expect(published?.status).toBe("published");
    expect((await auditRowsFor(versionRef)).map((r) => r.action).sort()).toEqual([
      "coefficient_version.create",
      "coefficient_version.publish",
    ]);
  });

  test("M1-RN007 importUnits writes one unit.create row per new unit, and unit.update when it re-imports a unit", async () => {
    const first = `I${RUN}-1`;
    const second = `I${RUN}-2`;
    const res = await importUnits(scope, [
      { row: 1, unitCode: first, unitType: "apartamento", floor: 1, areaM2: "50" },
      { row: 2, unitCode: second, unitType: "apartamento", floor: 2, areaM2: "51" },
    ]);
    if (!res.ok) throw new Error("import expected ok");
    expect(res.inserted).toBe(2);
    const unitIdOf = async (code: string) =>
      (await ownerTx(coId, (tx) => tx.select({ id: units.id }).from(units).where(and(eq(units.copropertyId, coId), eq(units.unitCode, code)))))[0]?.id;
    const idFirst = await unitIdOf(first);
    const idSecond = await unitIdOf(second);
    expect(idFirst).toBeDefined();
    expect(idSecond).toBeDefined();
    expect((await auditRowsFor(`unit:${idFirst}`)).map((r) => r.action)).toEqual(["unit.create"]);
    expect((await auditRowsFor(`unit:${idSecond}`)).map((r) => r.action)).toEqual(["unit.create"]);

    await importUnits(scope, [{ row: 1, unitCode: first, unitType: "apartamento", floor: 1, areaM2: "52" }]);
    expect((await auditRowsFor(`unit:${idFirst}`)).map((r) => r.action).sort()).toEqual(["unit.create", "unit.update"]);
  });

  test("M1-RN007 importUnits with a unit_code repeated in the file fails the repeat and audits the unit once", async () => {
    const dup = `D${RUN}-1`;
    const res = await importUnits(scope, [
      { row: 1, unitCode: dup, unitType: "apartamento", floor: 1, areaM2: "40" },
      { row: 2, unitCode: dup, unitType: "apartamento", floor: 1, areaM2: "41" },
    ]);
    if (!res.ok) throw new Error("import expected ok");
    expect(res.inserted).toBe(1);
    expect(res.failed.map((f) => f.line)).toEqual([2]);
    const id = (await ownerTx(coId, (tx) => tx.select({ id: units.id }).from(units).where(and(eq(units.copropertyId, coId), eq(units.unitCode, dup)))))[0]?.id;
    expect((await auditRowsFor(`unit:${id}`)).map((r) => r.action)).toEqual(["unit.create"]);
  });

  test("M1-RN007 importUnits that creates a coefficient version audits coefficient_version.create", async () => {
    const res = await importUnits(scope, [
      { row: 1, unitCode: `C${RUN}-1`, unitType: "apartamento", floor: 1, areaM2: "40", coefficient: "60" },
      { row: 2, unitCode: `C${RUN}-2`, unitType: "apartamento", floor: 2, areaM2: "41", coefficient: "40" },
    ]);
    if (!res.ok) throw new Error("import expected ok");
    expect(res.coefficientVersionId).not.toBeNull();
    const versionRef = `coefficient_version:${res.coefficientVersionId}`;
    expect((await auditRowsFor(versionRef)).map((r) => r.action)).toEqual(["coefficient_version.create"]);
  });
});
