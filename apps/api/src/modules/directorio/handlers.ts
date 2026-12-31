import { requireTenantContext } from "../../tenant/guard.ts";
import { isUuidV4 } from "../../tenant/auth-dev.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { hasAnyRole, hasCouncilShellAccess, Role } from "../../auth/roles.ts";
import {
  anonymizePerson,
  AreaOutOfRangeError,
  createPerson,
  createUnit,
  CopropertyNotFoundError,
  DuplicateRecordError,
  listPersons,
  createCoefficientVersion,
  getCurrentCoefficients,
  importUnits,
  listUnits,
  exportUnits,
  listUnitsOfUser,
  publishCoefficientVersion,
  VersionAlreadyPublishedError,
  VersionOrderError,
  CoefficientSumError,
  updateUnit,
  type CoefficientValueInput,
  type CreatePersonInput,
  type CreateUnitInput,
  type Page,
  type PersonRow,
  type UpdateUnitInput,
} from "./service.ts";
import { isUnitType, parseAreaM2, parseUnitImport } from "./onboarding.ts";

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 50;
const MAX_TEXT = 200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MAX_OFFSET = 1_000_000_000;
const MAX_IMPORT_BYTES = 1024 * 1024;

/** Strict decimal integer in [min, max]; rejects forms such as "9e30", "1.5" or "-1". */
function parseIntParam(raw: string | null, fallback: number, min: number, max: number): number | null {
  if (raw === null) return fallback;
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}

function parsePage(url: URL): Page | null {
  const limit = parseIntParam(url.searchParams.get("limit"), DEFAULT_LIMIT, 1, MAX_LIMIT);
  const offset = parseIntParam(url.searchParams.get("offset"), 0, 0, MAX_OFFSET);
  if (limit === null || offset === null) return null;
  return { limit, offset };
}

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 && t.length <= max ? t : null;
}

function optionalText(v: unknown, max: number): string | null | undefined {
  if (v === undefined || v === null || v === "") return null;
  return text(v, max) ?? undefined;
}

/** Write routes: tenant context + admin_ph (only role the M1 spec allows to write). */
async function adminContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.includes(Role.ADMIN_PH)) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

/**
 * Unit writes (CEO decision 2026-12-10, revocable by Julio): director is the administrative operator
 * and writes units next to admin_ph. Persons, coefficients and their versions stay admin_ph only.
 */
async function unitWriteContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!hasAnyRole(ctxOrErr.roles, [Role.ADMIN_PH, Role.DIRECTOR])) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

type ReadLevel = "admin" | "director" | "consejo" | "staff";

/**
 * Read routes (M1 DC-2). admin_ph reads everything. director reads units, persons and coefficients of the
 * coproperty where its membership has the director role: that membership is the portfolio link, and RLS is
 * per coproperty, so one request covers one coproperty. consejo reads units, coefficients and person names
 * of its own coproperty. Neither writes (write routes use adminContext).
 */
async function readContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (ctxOrErr.roles.includes(Role.ADMIN_PH)) return { ...ctxOrErr, level: "admin" as ReadLevel };
  if (ctxOrErr.roles.includes(Role.DIRECTOR)) return { ...ctxOrErr, level: "director" as ReadLevel };
  if (hasCouncilShellAccess(ctxOrErr.roles)) return { ...ctxOrErr, level: "consejo" as ReadLevel };
  return errorResponse("forbiddenRole");
}

/**
 * Units list (CEO decision 2026-12-10): staff reads units, so it has its own read level. Staff is kept
 * out of persons and coefficients, which use readContext and reject the "staff" level.
 */
async function unitsReadContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const readsMore =
    ctxOrErr.roles.includes(Role.ADMIN_PH) ||
    ctxOrErr.roles.includes(Role.DIRECTOR) ||
    hasCouncilShellAccess(ctxOrErr.roles);
  if (!readsMore && ctxOrErr.roles.includes(Role.STAFF)) return { ...ctxOrErr, level: "staff" as ReadLevel };
  return readContext(request);
}

/** Contact fields (email, phone) leave the response unless admin_ph. Fields are listed explicitly so new columns stay hidden until allowed. */
function personForReader(row: PersonRow, level: ReadLevel) {
  if (level === "admin") return row;
  if (level === "director") {
    return {
      id: row.id,
      copropertyId: row.copropertyId,
      countryCode: row.countryCode,
      documentType: row.documentType,
      documentNumber: row.documentNumber,
      fullName: row.fullName,
      createdAt: row.createdAt,
    };
  }
  return { id: row.id, fullName: row.fullName };
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

/** Reads the body as text, or returns null once it exceeds maxBytes (Content-Length first, then while streaming). */
async function readBoundedText(request: Request, maxBytes: number): Promise<string | null> {
  const declared = request.headers.get("content-length");
  if (declared !== null && Number(declared) > maxBytes) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function writeErrorResponse(err: unknown): Response {
  if (err instanceof CopropertyNotFoundError) return errorResponse("copropertyNotFound");
  if (err instanceof DuplicateRecordError) return errorResponse("duplicateRecord");
  if (err instanceof AreaOutOfRangeError) return errorResponse("validationFailed");
  throw err;
}

export async function handleListUnits(request: Request): Promise<Response> {
  const ctxOrErr = await unitsReadContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const page = parsePage(new URL(request.url));
  if (!page) return errorResponse("validationFailed");
  const rows = await listUnits(ctxOrErr, page);
  return Response.json({ units: rows, limit: page.limit, offset: page.offset });
}

/**
 * GET /v1/units/mine: only the units the signed-in residente/copropietario holds (M1 link).
 * The resident booking screen needs the unit ids it may book for; GET /v1/units stays staff-only.
 */
/** Spreadsheet formula guard for text cells: a leading = + - @ becomes text. Numbers never get the prefix. */
function csvText(value: string): string {
  const guarded = /^[=+\-@]/.test(value) && !Number.isFinite(Number(value)) ? `'${value}` : value;
  return /[",\r\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

/**
 * GET /v1/units/export (M1-B012): admin_ph and the council shell only. Unit columns only, no contact data.
 * CSV uses CRLF line endings, so a null area is an empty cell.
 */
export async function handleExportUnits(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!(ctxOrErr.roles.includes(Role.ADMIN_PH) || hasCouncilShellAccess(ctxOrErr.roles))) {
    return errorResponse("forbiddenRole");
  }
  const rows = await exportUnits(ctxOrErr);
  const lines = ["unit_code,unit_type,floor,area_m2", ...rows.map((r) => [
    csvText(r.unitCode),
    csvText(r.unitType),
    r.floor === null || r.floor === undefined ? "" : String(r.floor),
    r.areaM2 === null || r.areaM2 === undefined ? "" : String(r.areaM2),
  ].join(","))];
  return Response.json({
    fileName: "directorio-unidades.csv",
    contentType: "text/csv",
    count: rows.length,
    csv: lines.map((l) => `${l}\r\n`).join(""),
  });
}

export async function handleListMyUnits(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!hasAnyRole(ctxOrErr.roles, [Role.RESIDENTE, Role.COPROPIETARIO])) {
    return errorResponse("forbiddenRole");
  }
  const rows = await listUnitsOfUser(ctxOrErr.userId, ctxOrErr.copropertyId);
  return Response.json({ units: rows, limit: rows.length, offset: 0 });
}

export async function handleCreateUnit(request: Request): Promise<Response> {
  const ctxOrErr = await unitWriteContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  if (!body) return errorResponse("validationFailed");

  const unitCode = text(body.unit_code, MAX_TEXT);
  const unitType = text(body.unit_type, MAX_TEXT);
  const floor = body.floor === undefined || body.floor === null ? null : body.floor;
  const area = body.area_m2 === undefined || body.area_m2 === null ? null : body.area_m2;
  if (!unitCode || !unitType || !isUnitType(unitType)) return errorResponse("validationFailed");
  if (floor !== null && (!Number.isInteger(floor) || (floor as number) < -10 || (floor as number) > 200)) {
    return errorResponse("validationFailed");
  }
  const areaM2 = typeof area === "number" ? parseAreaM2(String(area)) : null;
  if (area !== null && areaM2 === null) {
    return errorResponse("validationFailed");
  }

  const input: CreateUnitInput = {
    unitCode,
    unitType,
    floor: floor as number | null,
    areaM2,
  };
  try {
    const row = await createUnit(ctxOrErr, input);
    return Response.json({ unit: row }, { status: 201 });
  } catch (err) {
    return writeErrorResponse(err);
  }
}

export async function handleListPersons(request: Request): Promise<Response> {
  const ctxOrErr = await readContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const page = parsePage(new URL(request.url));
  if (!page) return errorResponse("validationFailed");
  const rows = await listPersons(ctxOrErr, page);
  return Response.json({
    persons: rows.map((row) => personForReader(row, ctxOrErr.level)),
    limit: page.limit,
    offset: page.offset,
  });
}

export async function handleCreatePerson(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  if (!body) return errorResponse("validationFailed");

  const documentType = text(body.document_type, 32);
  const documentNumber = text(body.document_number, 32);
  const fullName = text(body.full_name, MAX_TEXT);
  const email = optionalText(body.email, MAX_TEXT);
  const phone = optionalText(body.phone, 32);
  if (!documentType || !documentNumber || !fullName) return errorResponse("validationFailed");
  if (email === undefined || (email !== null && !EMAIL_RE.test(email))) {
    return errorResponse("validationFailed");
  }
  if (phone === undefined) return errorResponse("validationFailed");

  const input: CreatePersonInput = { documentType, documentNumber, fullName, email, phone };
  try {
    const row = await createPerson(ctxOrErr, input);
    return Response.json({ person: row }, { status: 201 });
  } catch (err) {
    return writeErrorResponse(err);
  }
}

/**
 * M1-8 / D-M1-3: admin_ph only (adminContext). 409 with every reason, and no change, while the person is linked to the
 * coproperty or something is pending. Repeating it on an anonymized person answers 200 and writes nothing.
 */
export async function handleAnonymizePerson(request: Request, personId: string): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!isUuidV4(personId)) return errorResponse("validationFailed");
  const result = await anonymizePerson(ctxOrErr, personId);
  if (!result) return errorResponse("personNotFound");
  if (result.kind === "blocked") {
    const linked = result.blockers.some((b) => b.kind === "link");
    return errorResponse(linked ? "personLinkActive" : "personHasPendencies", { reasons: result.blockers });
  }
  return Response.json({ person: result.person });
}

export async function handleUpdateUnit(request: Request, unitId: string): Promise<Response> {
  const ctxOrErr = await unitWriteContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!isUuidV4(unitId)) return errorResponse("validationFailed");
  const body = await readJson(request);
  if (!body) return errorResponse("validationFailed");

  const input: UpdateUnitInput = {};
  // RN-3: coefficient belongs to a coefficient version, so a unit PATCH cannot change it.
  if (body.coefficient !== undefined) return errorResponse("unitCoefficientChange");
  if (body.unit_code !== undefined) {
    const v = text(body.unit_code, MAX_TEXT);
    if (!v) return errorResponse("validationFailed");
    input.unitCode = v;
  }
  if (body.unit_type !== undefined) {
    const v = text(body.unit_type, MAX_TEXT);
    if (!v || !isUnitType(v)) return errorResponse("validationFailed");
    input.unitType = v;
  }
  if (body.floor !== undefined) {
    const v = body.floor;
    if (v !== null && (!Number.isInteger(v) || (v as number) < -10 || (v as number) > 200)) {
      return errorResponse("validationFailed");
    }
    input.floor = v as number | null;
  }
  if (body.area_m2 !== undefined) {
    const v = body.area_m2;
    const areaM2 = typeof v === "number" ? parseAreaM2(String(v)) : null;
    if (v !== null && areaM2 === null) return errorResponse("validationFailed");
    input.areaM2 = areaM2;
  }
  if (Object.keys(input).length === 0) return errorResponse("validationFailed");

  try {
    const row = await updateUnit(ctxOrErr, unitId, input);
    if (!row) return errorResponse("unitNotFound");
    return Response.json({ unit: row });
  } catch (err) {
    return writeErrorResponse(err);
  }
}

/**
 * POST /v1/onboarding/imports?dry_run=true: text/csv body. Written in per-batch transactions (#355):
 * the route must NOT join the request transaction, or partial commits become savepoints of one tx.
 * Rows the parser rejected ride along in `failed`; valid rows still import.
 */
export async function handleImportUnits(request: Request): Promise<Response> {
  const ctxOrErr = await unitWriteContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readBoundedText(request, MAX_IMPORT_BYTES);
  if (body === null) return errorResponse("payloadTooLarge");
  const parsed = parseUnitImport(body);
  if (!parsed.ok) {
    if (parsed.kind === "format") return errorResponse("validationFailed", { message: parsed.message });
    return errorResponse("importRowsInvalid", { errors: parsed.errors });
  }
  const dryRun = ["1", "true"].includes(new URL(request.url).searchParams.get("dry_run") ?? "");
  try {
    const result = await importUnits(ctxOrErr, parsed.rows, {
      dryRun,
      failed: parsed.errors.map((e) => ({ line: e.row, reason: `${e.field}: ${e.message}` })),
    });
    if (!result.ok) {
      return errorResponse("coefficientSumInvalid", { sum: result.sum });
    }
    if (dryRun) return Response.json({ dry_run: true, ...result.plan });
    return Response.json(
      {
        inserted: result.inserted,
        updated: result.updated,
        failed: result.failed,
        persons: result.plan.persons,
        memberships: result.plan.memberships,
        coefficient_version_id: result.coefficientVersionId,
        coefficient_sum: result.plan.coefficientSum,
      },
      { status: 201 },
    );
  } catch (err) {
    return writeErrorResponse(err);
  }
}

/** GET /v1/coefficients/current: latest published version with its values and sum. */
export async function handleGetCurrentCoefficients(request: Request): Promise<Response> {
  const ctxOrErr = await readContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  try {
    const current = await getCurrentCoefficients(ctxOrErr);
    if (!current) return errorResponse("coefficientsNotPublished");
    return Response.json({ version: current.version, sum: current.sum, values: current.values });
  } catch (err) {
    return writeErrorResponse(err);
  }
}

const MAX_COEFFICIENT_VALUES = 5000;
const DATE_RE = /^(?!0000-)\d{4}-\d{2}-\d{2}$/;
const COEFFICIENT_RE = /^\d{1,4}(\.\d{1,6})?$/;

// Round-trip check: Date.parse rolls 2030-02-31 over to March and yields NaN for 2030-13-01.
function isCalendarDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** POST /v1/coefficients/versions: creates a draft. Body: { valid_from, values: [{ unit_id, value }] }. */
export async function handleCreateCoefficientVersion(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  if (!body) return errorResponse("validationFailed");

  const validFrom = typeof body.valid_from === "string" ? body.valid_from : "";
  if (!isCalendarDate(validFrom)) {
    return errorResponse("validationFailed", { message: "valid_from debe ser una fecha YYYY-MM-DD" });
  }
  if (!Array.isArray(body.values) || body.values.length === 0 || body.values.length > MAX_COEFFICIENT_VALUES) {
    return errorResponse("validationFailed", { message: "values debe tener entre 1 y 5000 elementos" });
  }
  const values: CoefficientValueInput[] = [];
  const seen = new Set<string>();
  for (const item of body.values as unknown[]) {
    const rec = item as Record<string, unknown> | null;
    const unitId = typeof rec?.unit_id === "string" ? rec.unit_id : "";
    const raw = typeof rec?.value === "string" || typeof rec?.value === "number" ? String(rec.value) : "";
    if (!isUuidV4(unitId) || !COEFFICIENT_RE.test(raw)) {
      return errorResponse("validationFailed", { message: "cada valor requiere unit_id UUID y value decimal (máx. 6 decimales)" });
    }
    if (seen.has(unitId)) return errorResponse("validationFailed", { message: "unit_id repetido en values" });
    seen.add(unitId);
    values.push({ unitId, value: raw });
  }

  try {
    const result = await createCoefficientVersion(ctxOrErr, { validFrom, values });
    if (!result.ok) return errorResponse("unknownUnits", { unitIds: result.unknownUnitIds });
    return Response.json(result.version, { status: 201 });
  } catch (err) {
    return writeErrorResponse(err);
  }
}

/** POST /v1/coefficients/versions/:id/publish. */
export async function handlePublishCoefficientVersion(request: Request, versionId: string): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!isUuidV4(versionId)) return errorResponse("validationFailed");
  try {
    const row = await publishCoefficientVersion(ctxOrErr, versionId);
    if (!row) return errorResponse("versionNotFound");
    return Response.json(row);
  } catch (err) {
    if (err instanceof VersionAlreadyPublishedError) return errorResponse("versionAlreadyPublished");
    if (err instanceof VersionOrderError) return errorResponse("versionOrderInvalid");
    if (err instanceof CoefficientSumError) return errorResponse("coefficientSumInvalid");
    return writeErrorResponse(err);
  }
}
