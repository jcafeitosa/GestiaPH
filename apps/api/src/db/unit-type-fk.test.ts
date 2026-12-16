// unit.unit_type references the unit_kind catalog (no fixed CHECK list). Tenant isolation is unchanged.
// Requires TEST_DATABASE_URL: runs as the owner role, the same one CI uses.
import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { units } from "./schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import { withTenantContext } from "../tenant/rls.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("unit.unit_type references the unit_kind catalog (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const otherCoId = crypto.randomUUID();

  test("a kind that is in the catalog is accepted, and one that is not is refused", async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "unit type fk" });
    await ownerInsertCoproperties({ id: coId, managementCompanyId: mcId, displayName: "FK A", countryCode: "CO" });

    const okId = crypto.randomUUID();
    await ownerTx(coId, (tx) =>
      tx.insert(units).values({
        id: okId,
        copropertyId: coId,
        countryCode: "CO",
        unitCode: `fk-ok-${okId}`,
        unitType: "bodega",
        kindCode: "bodega",
      }),
    );

    const badId = crypto.randomUUID();
    await expect(
      ownerTx(coId, (tx) =>
        tx.insert(units).values({
          id: badId,
          copropertyId: coId,
          countryCode: "CO",
          unitCode: `fk-bad-${badId}`,
          unitType: "tipo_inexistente",
          kindCode: "bodega",
        }),
      ),
    ).rejects.toThrow();
  });

  test("the unit stays invisible to another coproperty's tenant context", async () => {
    await ownerInsertCoproperties({ id: otherCoId, managementCompanyId: mcId, displayName: "FK B", countryCode: "CO" });
    const [row] = await ownerTx(coId, (tx) => tx.select({ id: units.id }).from(units).where(eq(units.copropertyId, coId)).limit(1));
    expect(row).toBeDefined();
    if (!row) return;
    const seenByOther = await withTenantContext(
      { userId: `fk-${crypto.randomUUID()}`, copropertyId: otherCoId, managementCompanyId: mcId },
      (tx) => tx.select({ id: units.id }).from(units).where(eq(units.id, row.id)),
    );
    expect(seenByOther).toHaveLength(0);
  });
});
