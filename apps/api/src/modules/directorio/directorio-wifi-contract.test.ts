// Contract conformance for the directorio, on-call and wifi routes: every success path is parsed with the zod
// response schema from @gestiaph/contracts/directorio, every write route gets one invalid-body case (4xx), and the
// request fixtures are validated with the body schema. Gated on TEST_DATABASE_URL. Rows are prefixed with a per-run id.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq, like } from "drizzle-orm";
import type { ZodType } from "zod";
import {
  coefficientCurrentSchema,
  coefficientVersionCreateBodySchema,
  coefficientVersionSchema,
  guestPasswordSchema,
  onboardingImportArchiveTooLargeSchema,
  onboardingImportBodySchema,
  onboardingImportDryRunResponseSchema,
  onboardingImportRejectedSchema,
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
import { zipSync } from "fflate";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import { oncallContact, persons, units, wifiCredential } from "../../db/schema.ts";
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
import { XLSX_CONTENT_TYPE } from "./import-xlsx.ts";
import { MAX_XLSX_UNCOMPRESSED_BYTES } from "./xlsx-archive.ts";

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
    bytes?: Uint8Array;
    contentType?: string;
    headers?: Record<string, string>;
  };

  function call(path: string, opts: Opts): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": opts.user, "x-coproperty-id": opts.copro, ...opts.headers });
    let body: string | Uint8Array | undefined;
    if (opts.bytes !== undefined) body = opts.bytes;
    else if (opts.raw !== undefined) body = opts.raw;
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

  const unitsNamed = (unitCode: string) =>
    ownerTx(A, (tx) => tx.select({ id: units.id }).from(units).where(eq(units.unitCode, unitCode)));

  test("POST /v1/onboarding/imports?dry_run=true: admin gets the dry-run summary (200) and nothing is written", async () => {
    const csv = `unit_code,unit_type\nT${RUN}-206,casa\n`;
    const res = await call("/v1/onboarding/imports?dry_run=true", { ...adminA, raw: csv, contentType: "text/csv" });
    const parsed = await parseOk(res, onboardingImportDryRunResponseSchema);
    expect(parsed.dry_run).toBe(true);
    expect(parsed.inserted).toBe(1);
    expect(parsed.coefficient_version).toBeNull();

    expect(await unitsNamed(`T${RUN}-206`)).toHaveLength(0);
  });

  test("POST /v1/onboarding/imports: one refused line refuses the whole file (422, nothing written; RN-5)", async () => {
    const mixed = `unit_code,unit_type\nT${RUN}-203,casa\nT${RUN}-204,garaje\n`;
    const res = await call("/v1/onboarding/imports", { ...adminA, raw: mixed, contentType: "text/csv" });
    const rejected = await parseOk(res, onboardingImportRejectedSchema, 422);
    expect(rejected.errors.map((e) => `${e.row}:${e.field}`)).toEqual(["3:unit_type"]);
    expect(await unitsNamed(`T${RUN}-203`)).toHaveLength(0);

    const dry = await call("/v1/onboarding/imports?dry_run=true", { ...adminA, raw: mixed, contentType: "text/csv" });
    expect(await parseOk(dry, onboardingImportRejectedSchema, 422)).toEqual(rejected);
  });

  test("POST /v1/onboarding/imports: text PostgreSQL cannot store is a row error (422), not a failed write", async () => {
    const csv = `unit_code,unit_type\nT${RUN}-207,casa\nT${RUN}-\u0000208,casa\n`;
    const res = await call("/v1/onboarding/imports", { ...adminA, raw: csv, contentType: "text/csv" });
    const rejected = await parseOk(res, onboardingImportRejectedSchema, 422);
    expect(rejected.errors.map((e) => `${e.row}:${e.field}`)).toEqual(["3:unit_code"]);
    expect(await unitsNamed(`T${RUN}-207`)).toHaveLength(0);
  });

  test("POST /v1/onboarding/imports: an xlsx that expands past the ceiling is refused (422, archive-limit body)", async () => {
    // A few kilobytes on disk, far past the ceiling once inflated: the upload limit does not catch it, the archive check does.
    const bomb = zipSync({ "xl/worksheets/sheet1.xml": new Uint8Array(MAX_XLSX_UNCOMPRESSED_BYTES + 1024 * 1024) }, { level: 9 });
    expect(bomb.byteLength).toBeLessThan(1024 * 1024);
    const res = await call("/v1/onboarding/imports", { ...adminA, bytes: bomb, contentType: XLSX_CONTENT_TYPE });
    await parseOk(res, onboardingImportArchiveTooLargeSchema, 422);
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
