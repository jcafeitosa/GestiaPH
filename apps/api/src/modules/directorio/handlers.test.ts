// M1 directorio routes: auth, role and input validation. Runs without a database: every
// assertion is decided before the first query. Dev auth is enabled for the duration.
import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { strToU8, zipSync } from "fflate";
import { createApp } from "../../app.ts";
import { auditLog, units } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "../../tenant/owner-write.ts";

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();

function req(
  method: string,
  path: string,
  user: string | null,
  body?: unknown,
): Request {
  const headers: Record<string, string> = { "x-coproperty-id": DEV_COPROPERTY_A };
  if (user) headers["x-dev-user-id"] = user;
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("M1 directorio routes: auth and role", () => {
  test("no dev user header gives 401", async () => {
    const res = await app.handle(req("GET", "/v1/units", null));
    expect(res.status).toBe(401);
  });

  test("residente gets 403 forbidden_role on GET /v1/units", async () => {
    const res = await app.handle(req("GET", "/v1/units", DEV_USER_ZETA));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("residente gets 403 on PATCH /v1/units/:id", async () => {
    const id = "6b1f3c2e-9a4d-4e7b-8c1a-2f5d9e0b7a31";
    const res = await app.handle(
      req("PATCH", `/v1/units/${id}`, DEV_USER_ZETA, { unit_type: "local" }),
    );
    expect(res.status).toBe(403);
  });

  test("residente gets 403 on POST /v1/units (spec T-4)", async () => {
    const res = await app.handle(req("POST", "/v1/units", DEV_USER_ZETA, {}));
    expect(res.status).toBe(403);
  });

  test("residente gets 403 on POST /v1/persons before any validation", async () => {
    const res = await app.handle(req("POST", "/v1/persons", DEV_USER_ZETA, {}));
    expect(res.status).toBe(403);
  });
});

describe("M1 directorio routes: input validation (admin_ph, no DB reached)", () => {
  test("POST /v1/units without unit_code gives 400", async () => {
    const res = await app.handle(
      req("POST", "/v1/units", DEV_USER_ALPHA, { unit_type: "apartamento" }),
    );
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("validation_failed");
  });

  test("POST /v1/units rejects non-positive area", async () => {
    const res = await app.handle(
      req("POST", "/v1/units", DEV_USER_ALPHA, {
        unit_code: "101",
        unit_type: "apartamento",
        area_m2: -3,
      }),
    );
    expect(res.status).toBe(400);
  });

  test("POST /v1/units rejects a non-object body", async () => {
    const res = await app.handle(req("POST", "/v1/units", DEV_USER_ALPHA, ["x"]));
    expect(res.status).toBe(400);
  });

  test("GET /v1/units rejects limit above 100", async () => {
    const res = await app.handle(
      req("GET", "/v1/units?limit=101", DEV_USER_ALPHA),
    );
    expect(res.status).toBe(400);
  });

  test("POST /v1/persons rejects malformed email", async () => {
    const res = await app.handle(
      req("POST", "/v1/persons", DEV_USER_ALPHA, {
        document_type: "CC",
        document_number: "1",
        full_name: "Ana",
        email: "no-es-correo",
      }),
    );
    expect(res.status).toBe(400);
  });

  test("POST /v1/persons without full_name gives 400", async () => {
    const res = await app.handle(
      req("POST", "/v1/persons", DEV_USER_ALPHA, {
        document_type: "CC",
        document_number: "1",
      }),
    );
    expect(res.status).toBe(400);
  });

  test("PATCH /v1/units/:id rejects a non-uuid id", async () => {
    const res = await app.handle(
      req("PATCH", "/v1/units/no-es-uuid", DEV_USER_ALPHA, { unit_type: "local" }),
    );
    expect(res.status).toBe(400);
  });

  test("PATCH /v1/units/:id with no updatable fields gives 400", async () => {
    const id = "6b1f3c2e-9a4d-4e7b-8c1a-2f5d9e0b7a31";
    const res = await app.handle(
      req("PATCH", `/v1/units/${id}`, DEV_USER_ALPHA, { unknown: 1 }),
    );
    expect(res.status).toBe(400);
  });

  test("PATCH /v1/units/:id rejects floor out of range", async () => {
    const id = "6b1f3c2e-9a4d-4e7b-8c1a-2f5d9e0b7a31";
    const res = await app.handle(
      req("PATCH", `/v1/units/${id}`, DEV_USER_ALPHA, { floor: 999 }),
    );
    expect(res.status).toBe(400);
  });

  test("POST /v1/units rejects a unit_type outside the catalogue", async () => {
    const res = await app.handle(
      req("POST", "/v1/units", DEV_USER_ALPHA, { unit_code: "101", unit_type: "garaje" }),
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("validation_failed");
  });

  test("POST /v1/units rejects area_m2 at or above the column range", async () => {
    const res = await app.handle(
      req("POST", "/v1/units", DEV_USER_ALPHA, {
        unit_code: "101",
        unit_type: "apartamento",
        area_m2: 1e9,
      }),
    );
    expect(res.status).toBe(400);
  });

  test("POST /v1/units rejects area_m2 that rounds to zero at 2 decimals", async () => {
    const res = await app.handle(
      req("POST", "/v1/units", DEV_USER_ALPHA, {
        unit_code: "102",
        unit_type: "apartamento",
        area_m2: 0.001,
      }),
    );
    expect(res.status).toBe(400);
  });

  test("PATCH /v1/units/:id rejects a unit_type outside the catalogue", async () => {
    const id = "6b1f3c2e-9a4d-4e7b-8c1a-2f5d9e0b7a31";
    const res = await app.handle(
      req("PATCH", `/v1/units/${id}`, DEV_USER_ALPHA, { unit_type: "garaje" }),
    );
    expect(res.status).toBe(400);
  });

  test("GET /v1/units rejects a non-decimal offset", async () => {
    const res = await app.handle(req("GET", "/v1/units?offset=9e30", DEV_USER_ALPHA));
    expect(res.status).toBe(400);
  });
});

describe("M1 onboarding import: auth and row validation (no DB reached)", () => {
  const onboard = (user: string | null, csv: string) =>
    app.handle(
      new Request("http://localhost/v1/onboarding/imports", {
        method: "POST",
        headers: {
          "x-coproperty-id": DEV_COPROPERTY_A,
          "content-type": "text/csv",
          ...(user ? { "x-dev-user-id": user } : {}),
        },
        body: csv,
      }),
    );

  test("residente gets 403 before the file is parsed", async () => {
    const res = await onboard(DEV_USER_ZETA, "unit_code,unit_type\n101,apartamento\n");
    expect(res.status).toBe(403);
  });

  test("every row invalid gives 422 with the row report and no DB write (#355)", async () => {
    const res = await onboard(DEV_USER_ALPHA, "unit_code,unit_type\n,apartamento\n,local\n");
    expect(res.status).toBe(422);
    const body = (await res.json()) as {
      error: string;
      errors: { row: number; field: string }[];
    };
    expect(body.error).toBe("import_rows_invalid");
    expect(body.errors).toEqual([
      expect.objectContaining({ row: 2, field: "unit_code" }),
      expect.objectContaining({ row: 3, field: "unit_code" }),
    ]);
  });

  test("missing required column gives 400", async () => {
    const res = await onboard(DEV_USER_ALPHA, "unit_type\napartamento\n");
    expect(res.status).toBe(400);
  });

  test("row with a unit_type outside the catalogue gives 422 and names the field", async () => {
    const res = await onboard(DEV_USER_ALPHA, "unit_code,unit_type\n101,garaje\n");
    expect(res.status).toBe(422);
    const body = (await res.json()) as { errors: { row: number; field: string }[] };
    expect(body.errors).toEqual([expect.objectContaining({ row: 2, field: "unit_type" })]);
  });

  test("CSV over 1 MiB gives 413 before parsing", async () => {
    const res = await onboard(DEV_USER_ALPHA, `unit_code,unit_type\n${"x".repeat(1024 * 1024)}\n`);
    expect(res.status).toBe(413);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("payload_too_large");
  });

  const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const onboardXlsx = (bytes: Uint8Array) =>
    app.handle(
      new Request("http://localhost/v1/onboarding/imports", {
        method: "POST",
        headers: { "x-coproperty-id": DEV_COPROPERTY_A, "content-type": XLSX_MIME, "x-dev-user-id": DEV_USER_ALPHA },
        body: bytes,
      }),
    );

  test(".xlsx upload is read as a workbook: a refused row gives 422 with its spreadsheet line (no DB write)", async () => {
    const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
    const xml = (body: string) => strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${body}`);
    const rows = [
      ["unit_code", "unit_type"],
      ["101", "garaje"],
    ];
    const sheetRows = rows
      .map((cells, r) => `<row r="${r + 1}">${cells.map((v, c) => `<c r="${"AB"[c]}${r + 1}" t="inlineStr"><is><t>${v}</t></is></c>`).join("")}</row>`)
      .join("");
    const bytes = zipSync({
      "[Content_Types].xml": xml(
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          "</Types>",
      ),
      "_rels/.rels": xml(`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
      "xl/workbook.xml": xml(`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Unidades" sheetId="1" r:id="rId1"/></sheets></workbook>`),
      "xl/_rels/workbook.xml.rels": xml(`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`),
      "xl/worksheets/sheet1.xml": xml(`<worksheet xmlns="${ns}"><sheetData>${sheetRows}</sheetData></worksheet>`),
    });
    const res = await onboardXlsx(bytes);
    expect(res.status).toBe(422);
    const body = (await res.json()) as { error: string; errors: { row: number; field: string }[] };
    expect(body.error).toBe("import_rows_invalid");
    expect(body.errors).toEqual([expect.objectContaining({ row: 2, field: "unit_type" })]);
  });

  test("bytes sent as .xlsx that are not a workbook are refused with the xlsx message, not read as CSV", async () => {
    const res = await onboardXlsx(strToU8("unit_code,unit_type\n101,casa\n"));
    expect(res.status).toBe(400);
    expect(await res.text()).toContain("El archivo no es un .xlsx válido");
  });

  test(".xlsx that expands past the ceiling is refused with 422 import_archive_too_large (no DB reached)", async () => {
    const bomb = zipSync({ "xl/worksheets/sheet1.xml": new Uint8Array(11 * 1024 * 1024) }, { level: 9 });
    expect(bomb.byteLength).toBeLessThan(1024 * 1024);
    const res = await onboardXlsx(bomb);
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: string }).error).toBe("import_archive_too_large");
  });

  test(".xls (OLE2) bytes sent as .xlsx get the legacy-format message, not the broken-workbook one", async () => {
    const ole = new Uint8Array(512);
    ole.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    const res = await onboardXlsx(ole);
    expect(res.status).toBe(400);
    expect(await res.text()).toContain("El formato .xls no es compatible: guarde el archivo como .xlsx o .csv");
  });
});

// G-TENANT over HTTP (spec M1 line 62): the header names coproperty B and the file carries a unit_code of A.
// Rows are real Postgres rows: gated on TEST_DATABASE_URL.
describe.skipIf(!process.env.TEST_DATABASE_URL)("M1 onboarding import over HTTP: cross-tenant (Postgres)", () => {
  const code = `http-xt-${crypto.randomUUID().slice(0, 8)}`;

  const importAs = (user: string, coproperty: string, unitType: string) =>
    app.handle(
      new Request("http://localhost/v1/onboarding/imports", {
        method: "POST",
        headers: { "x-coproperty-id": coproperty, "content-type": "text/csv", "x-dev-user-id": user },
        body: `unit_code,unit_type\n${code},${unitType}\n`,
      }),
    );

  const unitRows = (copropertyId: string) =>
    ownerTx(copropertyId, (tx) =>
      tx
        .select()
        .from(units)
        .where(and(eq(units.copropertyId, copropertyId), eq(units.unitCode, code))),
    );

  const auditActions = (copropertyId: string, entityRef: string) =>
    ownerTx(copropertyId, (tx) =>
      tx
        .select({ action: auditLog.action })
        .from(auditLog)
        .where(and(eq(auditLog.copropertyId, copropertyId), eq(auditLog.entityRef, entityRef))),
    );

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "M1 http test" });
    await ownerInsertCoproperties([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "B", countryCode: "CO" },
    ]);
    await ownerLinkActive(DEV_COPROPERTY_A, DEV_MANAGEMENT_COMPANY_ID);
    await ownerLinkActive(DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID);
    // The unit that exists in coproperty A, created through the route as its admin.
    const seeded = await importAs(DEV_USER_ALPHA, DEV_COPROPERTY_A, "apartamento");
    expect(seeded.status).toBe(201);
  });

  test("admin of A sends the header of B with A's unit_code: refused, and A's row is unchanged", async () => {
    const [before] = await unitRows(DEV_COPROPERTY_A);
    if (!before) throw new Error("A's unit row is missing");
    const res = await importAs(DEV_USER_ALPHA, DEV_COPROPERTY_B, "local");
    expect(res.status).toBe(403);
    expect(await unitRows(DEV_COPROPERTY_A)).toEqual([before]);
    expect(await unitRows(DEV_COPROPERTY_B)).toEqual([]);
  });

  test("admin of B sends the header of B with A's unit_code: 201 creates B's row and A's row and audit are unchanged", async () => {
    const [before] = await unitRows(DEV_COPROPERTY_A);
    if (!before) throw new Error("A's unit row is missing");
    const auditA = await auditActions(DEV_COPROPERTY_A, `unit:${before?.id}`);

    const res = await importAs(DEV_USER_BETA, DEV_COPROPERTY_B, "local");
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ inserted: 1, updated: 0 });

    expect(await unitRows(DEV_COPROPERTY_A)).toEqual([before]);
    expect(await auditActions(DEV_COPROPERTY_A, `unit:${before?.id}`)).toEqual(auditA);
    const inB = await unitRows(DEV_COPROPERTY_B);
    expect(inB).toHaveLength(1);
    expect(inB[0]?.id).not.toBe(before?.id);
    expect(inB[0]?.unitType).toBe("local");
  });
});

describe("M1 coefficient routes (no database)", () => {
  test("unit PATCH cannot change the coefficient: 409 coefficient_version_required (RN-3)", async () => {
    const res = await app.handle(
      req("PATCH", `/v1/units/${crypto.randomUUID()}`, DEV_USER_ALPHA, { coefficient: "12.5" }),
    );
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("coefficient_version_required");
  });

  test("version with an invalid valid_from is rejected before any query", async () => {
    const res = await app.handle(
      req("POST", "/v1/coefficients/versions", DEV_USER_ALPHA, {
        valid_from: "2030-02-31",
        values: [{ unit_id: crypto.randomUUID(), value: "10" }],
      }),
    );
    expect(res.status).toBe(400);
  });

  test("version value with more than 6 decimals is rejected", async () => {
    const res = await app.handle(
      req("POST", "/v1/coefficients/versions", DEV_USER_ALPHA, {
        valid_from: "2030-01-01",
        values: [{ unit_id: crypto.randomUUID(), value: "1.1234567" }],
      }),
    );
    expect(res.status).toBe(400);
  });

  test("the same unit twice in one version is rejected", async () => {
    const unit = crypto.randomUUID();
    const res = await app.handle(
      req("POST", "/v1/coefficients/versions", DEV_USER_ALPHA, {
        valid_from: "2030-01-01",
        values: [
          { unit_id: unit, value: "10" },
          { unit_id: unit, value: "20" },
        ],
      }),
    );
    expect(res.status).toBe(400);
  });

  test("non-admin cannot create a version", async () => {
    const res = await app.handle(
      req("POST", "/v1/coefficients/versions", DEV_USER_ZETA, {
        valid_from: "2030-01-01",
        values: [{ unit_id: crypto.randomUUID(), value: "10" }],
      }),
    );
    expect(res.status).toBe(403);
  });

  test("value above 4 integer digits is rejected (numeric(10,6) would overflow to 500)", async () => {
    const res = await app.handle(
      req("POST", "/v1/coefficients/versions", DEV_USER_ALPHA, {
        valid_from: "2030-01-01",
        values: [{ unit_id: crypto.randomUUID(), value: "10000" }],
      }),
    );
    expect(res.status).toBe(400);
  });

  test("impossible calendar month is rejected, not a 500", async () => {
    const res = await app.handle(
      req("POST", "/v1/coefficients/versions", DEV_USER_ALPHA, {
        valid_from: "2030-13-01",
        values: [{ unit_id: crypto.randomUUID(), value: "10" }],
      }),
    );
    expect(res.status).toBe(400);
  });

  test("year 0000 is rejected before any query", async () => {
    const res = await app.handle(
      req("POST", "/v1/coefficients/versions", DEV_USER_ALPHA, {
        valid_from: "0000-01-01",
        values: [{ unit_id: crypto.randomUUID(), value: "10" }],
      }),
    );
    expect(res.status).toBe(400);
  });
});
