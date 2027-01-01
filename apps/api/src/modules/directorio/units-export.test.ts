// M1 directorio export (spec M1-directorio.md, §1 Escopo, Export de directorio): admin_ph and the council shell only.
// director, residente, porteria and copropietario are refused with forbidden_role.
// Every case runs through the request transaction, so all need Postgres and are skipped without TEST_DATABASE_URL.
import { and, asc, eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { auditLog, units } from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_MU,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();
const enabled = Boolean(process.env.TEST_DATABASE_URL);

function req(method: string, path: string, user: string, copropertyId: string = DEV_COPROPERTY_A): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { "x-coproperty-id": copropertyId, "x-dev-user-id": user },
  });
}

describe.skipIf(!enabled)("M1 directorio export refuses roles outside admin_ph and the council shell (needs TEST_DATABASE_URL)", () => {
  const refused: [string, string][] = [
    ["director (ETA)", DEV_USER_ETA],
    ["residente (ZETA)", DEV_USER_ZETA],
    ["porteria (DELTA)", DEV_USER_DELTA],
    ["copropietario (MU)", DEV_USER_MU],
  ];
  for (const [label, user] of refused) {
    test(`${label} gets 403 forbidden_role`, async () => {
      const res = await app.handle(req("GET", "/v1/units/export", user));
      expect(res.status).toBe(403);
      const body: unknown = await res.json();
      expect(body).toMatchObject({ error: "forbidden_role" });
    });
  }
});

describe.skipIf(!enabled)("M1 directorio export (Postgres)", () => {
  const RUN = crypto.randomUUID().slice(0, 8);
  const unitCode = `EXP-${RUN}`;
  const otherCode = `OTHER-${RUN}`;

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "M1 export dev fixtures" });
    await ownerInsertCoproperties({
      id: DEV_COPROPERTY_A,
      managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
      displayName: "M1 export dev fixture A",
      countryCode: "CO",
    });
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(units).values({
        copropertyId: DEV_COPROPERTY_A,
        countryCode: "CO",
        unitCode,
        unitType: "apartamento",
        kindCode: "apartamento",
        floor: 3,
        areaM2: "58.50",
      }),
    );
    await ownerInsertCoproperties({
      id: DEV_COPROPERTY_B,
      managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
      displayName: "M1 export dev fixture B",
      countryCode: "CO",
    });
    await ownerTx(DEV_COPROPERTY_B, (tx) =>
      tx.insert(units).values({
        copropertyId: DEV_COPROPERTY_B,
        countryCode: "CO",
        unitCode: otherCode,
        unitType: "apartamento",
        kindCode: "apartamento",
      }),
    );
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(units).values({
        copropertyId: DEV_COPROPERTY_A,
        countryCode: "CO",
        unitCode: `${unitCode}-S`,
        unitType: "parqueadero",
        kindCode: "parqueadero",
        floor: -1,
        areaM2: null,
      }),
    );
  });

  test("admin_ph gets the unit list as CSV with the unit and no contact columns", async () => {
    const res = await app.handle(req("GET", "/v1/units/export", DEV_USER_ALPHA));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { fileName: string; contentType: string; count: number; csv: string };
    expect(body.fileName).toBe("directorio-unidades.csv");
    expect(body.contentType).toBe("text/csv");
    expect(body.csv.split("\r\n")[0]).toBe("unit_code,unit_type,floor,area_m2");
    expect(body.csv).toContain(`${unitCode},apartamento,3,58.50`);
    // A negative floor is a number, not a formula: no apostrophe prefix, and a null area is an empty cell.
    expect(body.csv).toContain(`${unitCode}-S,parqueadero,-1,\r\n`);
    expect(body.csv.toLowerCase()).not.toContain("email");
    expect(body.csv.toLowerCase()).not.toContain("phone");
  });

  test("export of coproperty A never lists a unit of coproperty B", async () => {
    const res = await app.handle(req("GET", "/v1/units/export", DEV_USER_ALPHA));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { csv: string };
    expect(body.csv).not.toContain(otherCode);
  });

  test("a user of coproperty A cannot export coproperty B by changing the header (403 forbidden_coproperty)", async () => {
    const admin = await app.handle(req("GET", "/v1/units/export", DEV_USER_ALPHA, DEV_COPROPERTY_B));
    const consejo = await app.handle(req("GET", "/v1/units/export", DEV_USER_GAMMA, DEV_COPROPERTY_B));
    for (const res of [admin, consejo]) {
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_coproperty" });
    }
  });

  test("consejo (GAMMA) gets the export", async () => {
    const res = await app.handle(req("GET", "/v1/units/export", DEV_USER_GAMMA));
    expect(res.status).toBe(200);
  });

  test("each export writes a unit.export audit row attributed to the caller", async () => {
    const before = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select({ id: auditLog.id })
        .from(auditLog)
        .where(and(eq(auditLog.copropertyId, DEV_COPROPERTY_A), eq(auditLog.action, "unit.export"))),
    );
    const res = await app.handle(req("GET", "/v1/units/export", DEV_USER_ALPHA));
    expect(res.status).toBe(200);
    const after = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select({ actorId: auditLog.actorId })
        .from(auditLog)
        .where(and(eq(auditLog.copropertyId, DEV_COPROPERTY_A), eq(auditLog.action, "unit.export")))
        .orderBy(asc(auditLog.seq)),
    );
    expect(after.length).toBe(before.length + 1);
    expect(after.at(-1)?.actorId).toBe(DEV_USER_ALPHA);
  });
});
