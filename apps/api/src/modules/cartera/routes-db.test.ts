// M8 cartera routes over HTTP with dev auth: the resident sees only their unit, staff reads any
// unit of the tenant, and an anonymous caller gets 401. Needs TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { billingCharges, units } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA, DEV_USER_ZETA } from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { linkResidentToUnit, unlinkResidentFixture } from "../operations/resident-fixture.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("M8 cartera routes (HTTP, Postgres)", () => {
  const app = createApp();
  const unitId = crypto.randomUUID();
  const otherUnitId = crypto.randomUUID();

  function call(path: string, userId?: string, copropertyId = DEV_COPROPERTY_A): Promise<Response> {
    const headers: Record<string, string> = { "x-coproperty-id": copropertyId };
    if (userId !== undefined) headers["x-dev-user-id"] = userId;
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { headers })));
  }

  beforeAll(async () => {
    // unit and person reference coproperties: make the dev coproperty exist regardless of the suite order.
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties({ id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" });
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.insert(units).values([
        { id: unitId, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: `MC-${unitId.slice(0, 8)}`, unitType: "apartamento", kindCode: "apartamento" },
        { id: otherUnitId, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: `MC-${otherUnitId.slice(0, 8)}`, unitType: "apartamento", kindCode: "apartamento" },
      ]).onConflictDoNothing();
      await tx.insert(billingCharges).values({
        copropertyId: DEV_COPROPERTY_A,
        countryCode: "CO",
        unitId,
        period: "2026-12-01",
        concept: "Cuota de administración",
        amountMinor: 45_000_000n,
        fundKind: "operativo",
        dueDate: "2026-12-15",
        createdBy: DEV_USER_ALPHA,
      }).onConflictDoNothing();
    });
    await linkResidentToUnit(DEV_USER_ZETA, unitId);
  });

  afterAll(async () => {
    await unlinkResidentFixture(DEV_USER_ZETA);
  });

  test("the resident sees the statement of their unit in Mi cuenta", async () => {
    const res = await call("/v1/billing/my-account?as_of=2026-12-20", DEV_USER_ZETA);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { units: { unit_id: string; balance_minor: string; charges: { concept: string; fund_kind: string }[] }[] };
    expect(body.units.map((u) => u.unit_id)).toEqual([unitId]);
    expect(body.units[0]?.charges[0]).toMatchObject({ concept: "Cuota de administración", fund_kind: "operativo" });
    expect(body.units[0]?.balance_minor).not.toBe("0");
  });

  test("the resident reads their own unit and is refused another one", async () => {
    expect((await call(`/v1/billing/units/${unitId}/statement`, DEV_USER_ZETA)).status).toBe(200);
    expect((await call(`/v1/billing/units/${otherUnitId}/statement`, DEV_USER_ZETA)).status).toBe(403);
  });

  test("an admin reads any unit of the tenant; an anonymous caller gets 401", async () => {
    expect((await call(`/v1/billing/units/${otherUnitId}/statement`, DEV_USER_ALPHA)).status).toBe(200);
    expect((await call("/v1/billing/my-account")).status).toBe(401);
  });

  test("an unknown unit is 404 for staff and 403 for a resident (existence is not leaked)", async () => {
    const unknown = crypto.randomUUID();
    expect((await call(`/v1/billing/units/${unknown}/statement`, DEV_USER_ALPHA)).status).toBe(404);
    expect((await call(`/v1/billing/units/${unknown}/statement`, DEV_USER_ZETA)).status).toBe(403);
  });
});
