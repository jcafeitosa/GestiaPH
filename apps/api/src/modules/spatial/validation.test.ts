// Configuración del directorio: unitNodes is computed on the server from unit.node_id. Runs only with TEST_DATABASE_URL.
import { describe, expect, test, beforeAll } from "bun:test";
import { eq } from "drizzle-orm";
import { units } from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { createSpaceNode, getConfigurationValidation } from "./service.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("configuración del directorio: validación en servidor (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const ctx = { userId: `val-${crypto.randomUUID()}`, copropertyId: coId, managementCompanyId: mcId };
  const unitIds = [crypto.randomUUID(), crypto.randomUUID()];

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "validation svc" });
    await ownerInsertCoproperties({ id: coId, managementCompanyId: mcId, displayName: "Val", countryCode: "CO" });
  });

  test("no units: unitNodes fails and total is 0", async () => {
    const v = await getConfigurationValidation(ctx);
    expect(v.unitNodes).toEqual({ status: "fail", total: 0, withoutNode: 0 });
    expect(v.sectorRepresentatives.status).toBe("pending_migration");
  });

  test("units without a node: unitNodes fails and counts them", async () => {
    for (const id of unitIds) {
      await ownerTx(coId, (tx) =>
        tx.insert(units).values({
          id,
          copropertyId: coId,
          countryCode: "CO",
          unitCode: `val-${id}`,
          unitType: "apartamento",
          kindCode: "apartamento",
        }),
      );
    }
    const v = await getConfigurationValidation(ctx);
    expect(v.unitNodes).toEqual({ status: "fail", total: 2, withoutNode: 2 });
  });

  test("every unit placed in the tree: unitNodes is ok", async () => {
    const torre = await createSpaceNode(ctx, { parentId: null, kind: "torre", code: "T1", name: "Torre 1", sort: 0 });
    for (const id of unitIds) {
      await ownerTx(coId, (tx) => tx.update(units).set({ nodeId: torre.id }).where(eq(units.id, id)));
    }
    const v = await getConfigurationValidation(ctx);
    expect(v.unitNodes).toEqual({ status: "ok", total: 2, withoutNode: 0 });
  });

  test("cross-tenant: counts only the caller's coproperty, never another one's unplaced units", async () => {
    // Self-contained: two fresh coproperties, so the result does not depend on the tests above.
    const placedCoId = crypto.randomUUID();
    const looseCoId = crypto.randomUUID();
    await ownerInsertCoproperties({ id: placedCoId, managementCompanyId: mcId, displayName: "Val placed", countryCode: "CO" });
    await ownerInsertCoproperties({ id: looseCoId, managementCompanyId: mcId, displayName: "Val loose", countryCode: "CO" });
    const placedCtx = { userId: `val-p-${crypto.randomUUID()}`, copropertyId: placedCoId, managementCompanyId: mcId };
    const looseCtx = { userId: `val-l-${crypto.randomUUID()}`, copropertyId: looseCoId, managementCompanyId: mcId };

    const torre = await createSpaceNode(placedCtx, { parentId: null, kind: "torre", code: "T1", name: "Torre 1", sort: 0 });
    const placedUnit = crypto.randomUUID();
    await ownerTx(placedCoId, (tx) =>
      tx.insert(units).values({
        id: placedUnit,
        copropertyId: placedCoId,
        countryCode: "CO",
        unitCode: `valp-${placedUnit}`,
        unitType: "apartamento",
        kindCode: "apartamento",
        nodeId: torre.id,
      }),
    );
    const looseUnit = crypto.randomUUID();
    await ownerTx(looseCoId, (tx) =>
      tx.insert(units).values({
        id: looseUnit,
        copropertyId: looseCoId,
        countryCode: "CO",
        unitCode: `vall-${looseUnit}`,
        unitType: "apartamento",
        kindCode: "apartamento",
      }),
    );

    // The placed coproperty stays "ok" although the other one has an unplaced unit; the other reports only its own.
    const placed = await getConfigurationValidation(placedCtx);
    expect(placed.unitNodes).toEqual({ status: "ok", total: 1, withoutNode: 0 });
    const loose = await getConfigurationValidation(looseCtx);
    expect(loose.unitNodes).toEqual({ status: "fail", total: 1, withoutNode: 1 });
  });
});
