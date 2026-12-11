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
});
