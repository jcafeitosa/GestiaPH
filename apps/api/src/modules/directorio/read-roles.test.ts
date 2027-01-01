// M1 directorio reads by role (DC-2). admin_ph reads contact data; director reads its portfolio
// without contact data; consejo reads units, coefficients and person names of its own coproperty.
// Unit writes: admin_ph and director. The direct person and coefficient write routes stay admin_ph only. Every case
// here runs through the request transaction, so all need Postgres and are skipped without TEST_DATABASE_URL.
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { inArray } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { persons, units } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();
const enabled = Boolean(process.env.TEST_DATABASE_URL);

// Response shapes of the list routes, read only to assert on the fields under test.
type PersonsBody = { persons: Record<string, unknown>[] };
type UnitsBody = { units: { id: string }[] };

/**
 * Ids of every unit the user can read. The list is paged (default 50) and the shared test database keeps rows from
 * earlier runs, so the assertion pages through the whole list instead of looking only at the first page.
 */
async function allUnitIds(user: string): Promise<string[]> {
  const ids: string[] = [];
  const limit = 100;
  for (let offset = 0; ; offset += limit) {
    const res = await app.handle(req("GET", `/v1/units?limit=${limit}&offset=${offset}`, user));
    expect(res.status).toBe(200);
    const page = ((await res.json()) as UnitsBody).units;
    ids.push(...page.map((u) => u.id));
    if (page.length < limit) return ids;
  }
}

function req(
  method: string,
  path: string,
  user: string,
  body?: unknown,
  copropertyId: string = DEV_COPROPERTY_A,
): Request {
  const headers: Record<string, string> = {
    "x-coproperty-id": copropertyId,
    "x-dev-user-id": user,
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe.skipIf(!enabled)("M1 directorio writes: admin_ph and director write units; staff and others are refused (needs TEST_DATABASE_URL)", () => {
  test("porteria cannot create a unit", async () => {
    const res = await app.handle(
      req("POST", "/v1/units", DEV_USER_DELTA, { unit_code: "301", unit_type: "apartamento" }),
    );
    expect(res.status).toBe(403);
    const body: unknown = await res.json();
    expect(body).toMatchObject({ error: "forbidden_role" });
  });

  test("porteria cannot update a unit", async () => {
    const res = await app.handle(
      req("PATCH", `/v1/units/${crypto.randomUUID()}`, DEV_USER_DELTA, { floor: 3 }),
    );
    expect(res.status).toBe(403);
  });

  // Passes the role gate for director, so it needs the database behind the handler.
  test.skipIf(!process.env.TEST_DATABASE_URL)("director passes the role gate on unit writes (CEO decision 2026-12-10)", async () => {
    const res = await app.handle(
      req("PATCH", `/v1/units/${crypto.randomUUID()}`, DEV_USER_ETA, { floor: 3 }),
    );
    expect(res.status).not.toBe(403);
  });

  test("consejo cannot create a person", async () => {
    const res = await app.handle(
      req("POST", "/v1/persons", DEV_USER_GAMMA, {
        document_type: "CC",
        document_number: "1",
        full_name: "X",
      }),
    );
    expect(res.status).toBe(403);
    const body: unknown = await res.json();
    expect(body).toMatchObject({ error: "forbidden_role" });
  });

  test("consejo cannot create a coefficient version", async () => {
    const res = await app.handle(
      req("POST", "/v1/coefficients/versions", DEV_USER_GAMMA, {
        valid_from: "2030-01-01",
        values: [{ unit_id: crypto.randomUUID(), value: "10" }],
      }),
    );
    expect(res.status).toBe(403);
  });
});

describe.skipIf(!enabled)("M1 directorio consejo is limited to its own coproperty (needs TEST_DATABASE_URL)", () => {
  test("consejo of A gets 403 forbidden_coproperty on B", async () => {
    const res = await app.handle(req("GET", "/v1/units", DEV_USER_GAMMA, undefined, DEV_COPROPERTY_B));
    expect(res.status).toBe(403);
    const body: unknown = await res.json();
    expect(body).toMatchObject({ error: "forbidden_coproperty" });
  });
});

describe.skipIf(!enabled)("M1 directorio reads by role (Postgres)", () => {
  const unitId = crypto.randomUUID();
  const personId = crypto.randomUUID();
  const personName = `DC2 ${crypto.randomUUID()}`;

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "DC-2 dev fixtures" });
    await ownerInsertCoproperties({
        id: DEV_COPROPERTY_A,
        managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
        displayName: "DC-2 dev fixture A",
        countryCode: "CO",
      });
    await ownerTx(DEV_COPROPERTY_A, (tx) => tx.insert(units).values({
      id: unitId,
      copropertyId: DEV_COPROPERTY_A,
      countryCode: "CO",
      unitCode: `dc2-${crypto.randomUUID()}`,
      unitType: "apartamento",
      kindCode: "apartamento",
    }));
    await ownerTx(DEV_COPROPERTY_A, (tx) => tx.insert(persons).values({
      id: personId,
      copropertyId: DEV_COPROPERTY_A,
      countryCode: "CO",
      documentType: "CC",
      documentNumber: crypto.randomUUID(),
      fullName: personName,
      email: "dc2@example.co",
      phone: "+573001112233",
    }));
  });

  afterAll(async () => {
    // The coproperty row stays: published coefficient versions cannot be deleted (RN-3), and the
    // cascade would reach them. Unit and person rows are removed.
    await db.delete(persons).where(inArray(persons.id, [personId]));
    await db.delete(units).where(inArray(units.id, [unitId]));
  });

  test("admin_ph reads contact fields of persons", async () => {
    const res = await app.handle(req("GET", "/v1/persons", DEV_USER_ALPHA));
    expect(res.status).toBe(200);
    const body = (await res.json()) as PersonsBody; // typed for the assertions below
    const found = body.persons.find((p) => p.id === personId);
    expect(found).toMatchObject({ fullName: personName, email: "dc2@example.co", phone: "+573001112233" });
  });

  test("director reads persons of its coproperty without contact fields", async () => {
    const res = await app.handle(req("GET", "/v1/persons", DEV_USER_ETA));
    expect(res.status).toBe(200);
    const body = (await res.json()) as PersonsBody; // typed for the assertions below
    const found = body.persons.find((p) => p.id === personId);
    expect(found).toBeDefined();
    expect(found).toHaveProperty("fullName", personName);
    expect(found).not.toHaveProperty("email");
    expect(found).not.toHaveProperty("phone");
  });

  test("director reads units of its coproperty", async () => {
    expect(await allUnitIds(DEV_USER_ETA)).toContain(unitId);
  });

  test("consejo reads units of its coproperty", async () => {
    expect(await allUnitIds(DEV_USER_GAMMA)).toContain(unitId);
  });

  test("consejo reads only the name of a person, with no contact or document fields", async () => {
    const res = await app.handle(req("GET", "/v1/persons", DEV_USER_GAMMA));
    expect(res.status).toBe(200);
    const body = (await res.json()) as PersonsBody; // typed for the assertions below
    const found = body.persons.find((p) => p.id === personId);
    expect(found).toEqual({ id: personId, fullName: personName });
  });

  test("director and consejo pass the coefficient read gate", async () => {
    for (const user of [DEV_USER_ETA, DEV_USER_GAMMA]) {
      const res = await app.handle(req("GET", "/v1/coefficients/current", user));
      expect(res.status).not.toBe(403);
    }
  });
});
