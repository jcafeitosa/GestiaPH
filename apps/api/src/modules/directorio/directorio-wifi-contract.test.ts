// Contract conformance for the directorio, on-call and wifi routes: every success path is parsed with the zod
// response schema from @gestiaph/contracts/directorio, every write route gets one invalid-body case (4xx), and the
// request fixtures are validated with the body schema. Gated on TEST_DATABASE_URL. Rows are prefixed with a per-run id.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { count, eq, like } from "drizzle-orm";
import type { ZodType } from "zod";
import {
  coefficientCurrentSchema,
  coefficientVersionCreateBodySchema,
  coefficientVersionSchema,
  guestPasswordSchema,
  onboardingImportBodySchema,
  onboardingImportResponseSchema,
  oncallContactCreateBodySchema,
  oncallContactPatchBodySchema,
  oncallContactResponseSchema,
  oncallContactsListSchema,
  personCreateBodySchema,
  personResponseSchema,
  personsListQuerySchema,
  personsListSchema,
  unitCreateBodySchema,
  unitPatchBodySchema,
  unitResponseSchema,
  unitsListQuerySchema,
  unitsListSchema,
  wifiCredentialCreateBodySchema,
  wifiCredentialResponseSchema,
  wifiCredentialsListSchema,
  wifiPasswordChangeBodySchema,
} from "@gestiaph/contracts/directorio";
import { radiusAuthorizeBodySchema, radiusAuthorizeResponseSchema } from "@gestiaph/contracts/wifi-nas";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import { coefficientValues, coefficientVersions, oncallContact, persons, units, wifiCredential } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ensureDevMemberships, ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const RUN = crypto.randomUUID().slice(0, 8);

const MASTER = `contract-guest-master-${RUN}-0000000000`;
const WIFI_PASSWORD = `contrato-wifi-${RUN}-ok`;
const WIFI_NEW_PASSWORD = `contrato-nueva-${RUN}-ok`;
const WIFI_USERNAME = `w${RUN}1`;

/** Successful JSON body, parsed with the route's response schema. */
async function parseOk<T>(res: Response, schema: ZodType<T>, status = 200): Promise<T> {
  expect(res.status).toBe(status);
  return schema.parse(await res.json());
}

function expectClientError(res: Response): void {
  expect(res.status).toBeGreaterThanOrEqual(400);
  expect(res.status).toBeLessThan(500);
}

/** Rows of coefficient_version and coefficient_value of one coproperty: a rejected draft must leave both unchanged. */
async function coefficientRowCounts(copropertyId: string): Promise<{ versions: number; values: number }> {
  return ownerTx(copropertyId, async (tx) => {
    const [versions] = await tx
      .select({ n: count() })
      .from(coefficientVersions)
      .where(eq(coefficientVersions.copropertyId, copropertyId));
    const [values] = await tx
      .select({ n: count() })
      .from(coefficientValues)
      .where(eq(coefficientValues.copropertyId, copropertyId));
    return { versions: Number(versions?.n ?? 0), values: Number(values?.n ?? 0) };
  });
}

/** Next valid_from after the current published version of a coproperty (fixed start when none is published). */
function nextAfter(validFrom: string | null): string {
  if (!validFrom) return "2099-01-01";
  const d = new Date(`${validFrom}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

describe.skipIf(!enabled)("directorio, on-call and wifi contracts (HTTP, Postgres)", () => {
  const app = createApp();
  const A = DEV_COPROPERTY_A;
  const B = DEV_COPROPERTY_B;
  const prevMaster = process.env.WIFI_GUEST_MASTER_KEY;

  type Opts = {
    user: string;
    copro: string;
    method?: string;
    body?: unknown;
    raw?: string;
    contentType?: string;
    headers?: Record<string, string>;
  };

  function call(path: string, opts: Opts): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": opts.user, "x-coproperty-id": opts.copro, ...opts.headers });
    let body: string | undefined;
    if (opts.raw !== undefined) body = opts.raw;
    else if (opts.body !== undefined) body = JSON.stringify(opts.body);
    if (body !== undefined) headers.set("content-type", opts.contentType ?? "application/json");
    const method = opts.method ?? (body !== undefined ? "POST" : "GET");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method, headers, body })));
  }

  const adminA = { user: DEV_USER_ALPHA, copro: A };
  const adminB = { user: DEV_USER_BETA, copro: B };
  const directorA = { user: DEV_USER_ETA, copro: A };
  const councilA = { user: DEV_USER_GAMMA, copro: A };
  const staffA = { user: DEV_USER_THETA, copro: A };
  const porteriaA = { user: DEV_USER_DELTA, copro: A };
  const residentA = { user: DEV_USER_ZETA, copro: A };

  beforeAll(async () => {
    process.env.WIFI_GUEST_MASTER_KEY = MASTER;
    const now = new Date();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
      { id: A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ]);
    for (const id of [DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_ETA, DEV_USER_GAMMA, DEV_USER_THETA, DEV_USER_DELTA, DEV_USER_ZETA]) {
      await db
        .insert(user)
        .values({ id, name: "contract", email: `${id}@test.local`, emailVerified: false, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    // wifi_credential_user_member_fk needs memberships(ZETA, A). Other suites create and delete that row, so the test ensures it.
    await ensureDevMemberships();
  });

  afterAll(async () => {
    // Only rows created by this run (per-run prefixes). Dev fixtures are not touched.
    await ownerTx(A, async (tx) => {
      await tx.delete(wifiCredential).where(like(wifiCredential.username, `w${RUN}%`));
      await tx.delete(persons).where(like(persons.fullName, `%${RUN}%`));
      await tx.delete(oncallContact).where(like(oncallContact.fullName, `%${RUN}%`));
      await tx.delete(units).where(like(units.unitCode, `T${RUN}%`));
    });
    // Units of coproperty B stay: they back a published coefficient version, whose values are immutable (RN-3).
    if (prevMaster === undefined) delete process.env.WIFI_GUEST_MASTER_KEY;
    else process.env.WIFI_GUEST_MASTER_KEY = prevMaster;
  });

  // ---- /v1/units ----

  let unitId = "";
  test("POST /v1/units: admin creates a unit (201); invalid unit_type is a 4xx", async () => {
    const body = { unit_code: `T${RUN}-101`, unit_type: "apartamento", floor: 1, area_m2: 62.5 };
    unitCreateBodySchema.parse(body);
    const res = await call("/v1/units", { ...adminA, body });
    const parsed = await parseOk(res, unitResponseSchema, 201);
    unitId = parsed.unit.id;
    expect(parsed.unit.unitCode).toBe(`T${RUN}-101`);

    expectClientError(await call("/v1/units", { ...adminA, body: { unit_code: `T${RUN}-bad`, unit_type: "bodega" } }));
  });

  test("GET /v1/units: staff reads the list with paging (200); limit 0 is a 4xx", async () => {
    const query = { limit: "5", offset: "0" };
    unitsListQuerySchema.parse(query);
    const res = await call(`/v1/units?limit=${query.limit}&offset=${query.offset}`, staffA);
    const parsed = await parseOk(res, unitsListSchema);
    expect(parsed.limit).toBe(5);
    expect(parsed.units.length).toBeLessThanOrEqual(5);

    expectClientError(await call("/v1/units?limit=0", adminA));
  });

  test("PATCH /v1/units/:id: admin updates floor and area (200); empty patch and coefficient are 4xx", async () => {
    const body = { floor: 2, area_m2: 70 };
    unitPatchBodySchema.parse(body);
    const res = await call(`/v1/units/${unitId}`, { ...adminA, method: "PATCH", body });
    const parsed = await parseOk(res, unitResponseSchema);
    expect(parsed.unit.floor).toBe(2);
    expect(parsed.unit.areaM2).toBe("70.00");

    expectClientError(await call(`/v1/units/${unitId}`, { ...adminA, method: "PATCH", body: {} }));
    expectClientError(await call(`/v1/units/${unitId}`, { ...adminA, method: "PATCH", body: { coefficient: 5 } }));
  });

  // ---- /v1/persons ----

  test("GET /v1/persons: admin (full rows), director and council (narrowed) read the list (200)", async () => {
    unitsListQuerySchema.parse({ limit: "10" });
    personsListQuerySchema.parse({ limit: "10" });
    await parseOk(await call("/v1/persons?limit=10", adminA), personsListSchema);
    await parseOk(await call("/v1/persons?limit=10", directorA), personsListSchema);
    await parseOk(await call("/v1/persons?limit=10", councilA), personsListSchema);
    expectClientError(await call("/v1/persons?limit=abc", adminA));
  });

  test("POST /v1/persons: admin creates a person (201); missing full_name is a 4xx", async () => {
    const body = {
      document_type: "CC",
      document_number: `${RUN}001`,
      full_name: `Persona Contrato ${RUN}`,
      email: "contrato@test.local",
      phone: "3001234567",
    };
    personCreateBodySchema.parse(body);
    const parsed = await parseOk(await call("/v1/persons", { ...adminA, body }), personResponseSchema, 201);
    expect(parsed.person.fullName).toBe(`Persona Contrato ${RUN}`);

    expectClientError(await call("/v1/persons", { ...adminA, body: { document_type: "CC", document_number: `${RUN}002` } }));
  });

  // ---- /v1/onboarding/imports (text/csv) ----

  test("POST /v1/onboarding/imports: admin imports a CSV (201); unknown header is a 4xx", async () => {
    const csv = `unit_code,unit_type,floor,area_m2\nT${RUN}-201,casa,0,50.00\nT${RUN}-202,local,,\n`;
    onboardingImportBodySchema.parse(csv);
    const res = await call("/v1/onboarding/imports", { ...adminA, raw: csv, contentType: "text/csv" });
    const parsed = await parseOk(res, onboardingImportResponseSchema, 201);
    expect(parsed.inserted).toBe(2);

    const bad = `codigo,tipo\nX,casa\n`;
    expectClientError(await call("/v1/onboarding/imports", { ...adminA, raw: bad, contentType: "text/csv" }));
  });

  // ---- /v1/coefficients/* (coproperty B: its units and its published version are created here) ----

  let unitB1 = "";
  let unitB2 = "";
  let versionId = "";
  let validFrom = "";

  test("POST /v1/coefficients/versions: admin creates a draft (201); bad valid_from is a 4xx", async () => {
    const u1 = await parseOk(
      await call("/v1/units", { ...adminB, body: { unit_code: `T${RUN}-B1`, unit_type: "apartamento" } }),
      unitResponseSchema,
      201,
    );
    const u2 = await parseOk(
      await call("/v1/units", { ...adminB, body: { unit_code: `T${RUN}-B2`, unit_type: "apartamento" } }),
      unitResponseSchema,
      201,
    );
    unitB1 = u1.unit.id;
    unitB2 = u2.unit.id;

    const current = await call("/v1/coefficients/current", adminB);
    const currentFrom = current.status === 200 ? coefficientCurrentSchema.parse(await current.json()).version.validFrom : null;
    validFrom = nextAfter(currentFrom);
    const body = {
      valid_from: validFrom,
      values: [
        { unit_id: unitB1, value: "60" },
        { unit_id: unitB2, value: 40 },
      ],
    };
    coefficientVersionCreateBodySchema.parse(body);
    const parsed = await parseOk(await call("/v1/coefficients/versions", { ...adminB, body }), coefficientVersionSchema, 201);
    expect(parsed.status).toBe("draft");
    versionId = parsed.id;

    expectClientError(
      await call("/v1/coefficients/versions", { ...adminB, body: { valid_from: "2030-02-31", values: body.values } }),
    );
  });

  test("POST /v1/coefficients/versions/:id/publish: admin publishes the draft (200); unknown id is a 4xx", async () => {
    const parsed = await parseOk(
      await call(`/v1/coefficients/versions/${versionId}/publish`, { ...adminB, method: "POST" }),
      coefficientVersionSchema,
    );
    expect(parsed.status).toBe("published");
    expectClientError(await call(`/v1/coefficients/versions/${crypto.randomUUID()}/publish`, { ...adminB, method: "POST" }));
  });

  // The units are real (coproperty B), so a regression that let the draft through would write rows and fail the count.
  test("T-11: POST /v1/coefficients/versions with a sum other than 100 % is 422 coefficient_sum_invalid and writes nothing (RN-2, D-M1-4)", async () => {
    const before = await coefficientRowCounts(B);
    const res = await call("/v1/coefficients/versions", {
      ...adminB,
      body: {
        valid_from: "2099-01-01",
        values: [
          { unit_id: unitB1, value: "60" },
          { unit_id: unitB2, value: "39.999999" },
        ],
      },
    });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: string; sum: string };
    expect(body.error).toBe("coefficient_sum_invalid");
    expect(body.sum).toBe("99.999999");
    expect(await coefficientRowCounts(B)).toEqual(before);
  });

  test("T-10: POST /v1/coefficients/versions with a zero coefficient is 422 coefficient_zero_invalid and writes nothing (RN-2, D-M1-2)", async () => {
    const before = await coefficientRowCounts(B);
    const res = await call("/v1/coefficients/versions", {
      ...adminB,
      body: {
        valid_from: "2099-01-01",
        values: [
          { unit_id: unitB1, value: "0" },
          { unit_id: unitB2, value: "100" },
        ],
      },
    });
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: string }).error).toBe("coefficient_zero_invalid");
    expect(await coefficientRowCounts(B)).toEqual(before);
  });

  // The route's COEFFICIENT_VALUE_RE refuses any sign before the service, so a negative is 400 validation_failed here,
  // not the service's 422 coefficient_negative_invalid. Checked for signed strings, a leading space and a JSON number.
  test("T-10 negative: POST /v1/coefficients/versions with a signed value is 400 validation_failed and writes nothing (RN-2, D-M1-2)", async () => {
    const before = await coefficientRowCounts(B);
    const bodies = [
      [
        { unit_id: unitB1, value: "-1" },
        { unit_id: unitB2, value: "101" },
      ],
      [
        { unit_id: unitB1, value: "100.5" },
        { unit_id: unitB2, value: "-1.5" },
      ],
      [
        { unit_id: unitB1, value: " -0.5" },
        { unit_id: unitB2, value: "100.5" },
      ],
      [
        { unit_id: unitB1, value: -1 },
        { unit_id: unitB2, value: 101 },
      ],
    ];
    for (const values of bodies) {
      const res = await call("/v1/coefficients/versions", { ...adminB, body: { valid_from: "2099-01-01", values } });
      expect(res.status).toBe(400);
      expect(((await res.json()) as { error: string }).error).toBe("validation_failed");
    }
    expect(await coefficientRowCounts(B)).toEqual(before);
  });

  test("GET /v1/coefficients/current: director reads the published version with values and sum (200)", async () => {
    const parsed = await parseOk(await call("/v1/coefficients/current", { user: DEV_USER_BETA, copro: B }), coefficientCurrentSchema);
    expect(parsed.version.id).toBe(versionId);
    expect(parsed.values.map((v) => v.unitId)).toEqual(expect.arrayContaining([unitB1, unitB2]));
  });

  // ---- /v1/oncall-contacts ----

  let contactId = "";
  test("GET /v1/oncall-contacts: porteria and council read the list (200); resident is 403", async () => {
    await parseOk(await call("/v1/oncall-contacts", porteriaA), oncallContactsListSchema);
    await parseOk(await call("/v1/oncall-contacts", councilA), oncallContactsListSchema);
    expect((await call("/v1/oncall-contacts", residentA)).status).toBe(403);
  });

  test("POST /v1/oncall-contacts: admin creates a contact (201); invalid phone is a 4xx", async () => {
    const body = {
      fullName: `Plantón ${RUN}`,
      phone: "+57 300 123 4567",
      schedule: "Lun-Vie 18:00-08:00",
      escalationOrder: 10,
    };
    oncallContactCreateBodySchema.parse(body);
    const parsed = await parseOk(await call("/v1/oncall-contacts", { ...adminA, body }), oncallContactResponseSchema, 201);
    contactId = parsed.contact.id;

    expectClientError(
      await call("/v1/oncall-contacts", { ...adminA, body: { ...body, phone: "llama-me" } }),
    );
  });

  test("PATCH /v1/oncall-contacts/:id: admin updates the schedule (200); out-of-range order is a 4xx", async () => {
    const body = { schedule: "Fines de semana 00:00-23:59" };
    oncallContactPatchBodySchema.parse(body);
    const parsed = await parseOk(
      await call(`/v1/oncall-contacts/${contactId}`, { ...adminA, method: "PATCH", body }),
      oncallContactResponseSchema,
    );
    expect(parsed.contact.schedule).toBe(body.schedule);

    expectClientError(
      await call(`/v1/oncall-contacts/${contactId}`, { ...adminA, method: "PATCH", body: { escalationOrder: 99 } }),
    );
  });

  test("DELETE /v1/oncall-contacts/:id: admin deletes the contact (204)", async () => {
    const res = await call(`/v1/oncall-contacts/${contactId}`, { ...adminA, method: "DELETE" });
    expect(res.status).toBe(204);
  });

  // ---- /v1/wifi/* and RADIUS ----

  let credentialId = "";
  test("POST /v1/wifi/credentials: resident creates a credential (201); short password is a 4xx", async () => {
    const body = { username: WIFI_USERNAME, password: WIFI_PASSWORD };
    wifiCredentialCreateBodySchema.parse(body);
    const parsed = await parseOk(await call("/v1/wifi/credentials", { ...residentA, body }), wifiCredentialResponseSchema, 201);
    credentialId = parsed.credential.id;

    expectClientError(await call("/v1/wifi/credentials", { ...residentA, body: { username: "ab", password: "corta" } }));
  });

  test("GET /v1/wifi/credentials: resident lists own active credentials (200)", async () => {
    const parsed = await parseOk(await call("/v1/wifi/credentials", residentA), wifiCredentialsListSchema);
    expect(parsed.credentials.map((c) => c.id)).toContain(credentialId);
  });

  test("PUT /v1/wifi/credentials/:id/password: resident changes the password (200); short password is a 4xx", async () => {
    const body = { password: WIFI_NEW_PASSWORD };
    wifiPasswordChangeBodySchema.parse(body);
    const parsed = await parseOk(
      await call(`/v1/wifi/credentials/${credentialId}/password`, { ...residentA, method: "PUT", body }),
      wifiCredentialResponseSchema,
    );
    expect(parsed.credential.rotatedAt).not.toBeNull();

    expectClientError(
      await call(`/v1/wifi/credentials/${credentialId}/password`, { ...residentA, method: "PUT", body: { password: "corta" } }),
    );
  });

  test("radius contract: the rlm_rest body and the Accept/Reject answers match the wifi-nas schemas", () => {
    // The endpoint itself (per-NAS Bearer key) is exercised by wifi/radius-handlers.test.ts.
    radiusAuthorizeBodySchema.parse({ username: WIFI_USERNAME, password: WIFI_NEW_PASSWORD });
    radiusAuthorizeResponseSchema.parse({ control: { "Auth-Type": "Accept" }, reply: {} });
    radiusAuthorizeResponseSchema.parse({ control: { "Auth-Type": "Reject" } });
  });

  test("GET /v1/wifi/guest-password: porteria reads the daily guest password (200)", async () => {
    const parsed = await parseOk(await call("/v1/wifi/guest-password", porteriaA), guestPasswordSchema);
    expect(parsed.guest.username).toBe("gest");
  });

  test("DELETE /v1/wifi/credentials/:id: resident revokes the credential (200)", async () => {
    const parsed = await parseOk(
      await call(`/v1/wifi/credentials/${credentialId}`, { ...residentA, method: "DELETE" }),
      wifiCredentialResponseSchema,
    );
    expect(parsed.credential.status).toBe("revoked");
  });
});
