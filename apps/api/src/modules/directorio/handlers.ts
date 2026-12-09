import { requireTenantContext } from "../../tenant/guard.ts";
import { isUuidV4 } from "../../tenant/auth-dev.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { Role } from "../../auth/roles.ts";
import {
  createPerson,
  createUnit,
  CopropertyNotFoundError,
  DuplicateRecordError,
  listPersons,
  createCoefficientVersion,
  getCurrentCoefficients,
  importUnits,
  listUnits,
  publishCoefficientVersion,
  VersionAlreadyPublishedError,
  VersionOrderError,
  updateUnit,
  type CoefficientValueInput,
  type CreatePersonInput,
  type CreateUnitInput,
  type Page,
  type UpdateUnitInput,
} from "./service.ts";
import { parseUnitImport } from "./onboarding.ts";

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 50;
const MAX_TEXT = 200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parsePage(url: URL): Page | null {
  const limitRaw = url.searchParams.get("limit");
  const offsetRaw = url.searchParams.get("offset");
  const limit = limitRaw === null ? DEFAULT_LIMIT : Number(limitRaw);
  const offset = offsetRaw === null ? 0 : Number(offsetRaw);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) return null;
  if (!Number.isInteger(offset) || offset < 0) return null;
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

/** Shared by all four routes: tenant context + admin_ph (only role the M1 spec allows to write). */
async function adminContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.includes(Role.ADMIN_PH)) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

function writeErrorResponse(err: unknown): Response {
  if (err instanceof CopropertyNotFoundError) return errorResponse("copropertyNotFound");
  if (err instanceof DuplicateRecordError) return errorResponse("duplicateRecord");
  throw err;
}

export async function handleListUnits(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const page = parsePage(new URL(request.url));
  if (!page) return errorResponse("validationFailed");
  const rows = await listUnits(ctxOrErr, page);
  return Response.json({ units: rows, limit: page.limit, offset: page.offset });
}

export async function handleCreateUnit(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  if (!body) return errorResponse("validationFailed");

  const unitCode = text(body.unit_code, MAX_TEXT);
  const unitType = text(body.unit_type, MAX_TEXT);
  const floor = body.floor === undefined || body.floor === null ? null : body.floor;
  const area = body.area_m2 === undefined || body.area_m2 === null ? null : body.area_m2;
  if (!unitCode || !unitType) return errorResponse("validationFailed");
  if (floor !== null && (!Number.isInteger(floor) || (floor as number) < -10 || (floor as number) > 200)) {
    return errorResponse("validationFailed");
  }
  if (area !== null && (typeof area !== "number" || !Number.isFinite(area) || area <= 0)) {
    return errorResponse("validationFailed");
  }

  const input: CreateUnitInput = {
    unitCode,
    unitType,
    floor: floor as number | null,
    areaM2: area === null ? null : (area as number).toFixed(2),
  };
  try {
    const row = await createUnit(ctxOrErr, input);
    return Response.json({ unit: row }, { status: 201 });
  } catch (err) {
    return writeErrorResponse(err);
  }
}

export async function handleListPersons(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const page = parsePage(new URL(request.url));
  if (!page) return errorResponse("validationFailed");
  const rows = await listPersons(ctxOrErr, page);
  return Response.json({ persons: rows, limit: page.limit, offset: page.offset });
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

export async function handleUpdateUnit(request: Request, unitId: string): Promise<Response> {
  const ctxOrErr = await adminContext(request);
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
    if (!v) return errorResponse("validationFailed");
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
    if (v !== null && (typeof v !== "number" || !Number.isFinite(v) || v <= 0)) {
      return errorResponse("validationFailed");
    }
    input.areaM2 = v === null ? null : (v as number).toFixed(2);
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

/** POST /v1/onboarding/imports: text/csv body; all rows validated and written in one transaction (RN-5). */
export async function handleImportUnits(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await request.text();
  const parsed = parseUnitImport(body);
  if (!parsed.ok) {
    if (parsed.kind === "format") return errorResponse("validationFailed", { message: parsed.message });
    return errorResponse("importRowsInvalid", { errors: parsed.errors });
  }
  try {
    const result = await importUnits(ctxOrErr, parsed.rows);
    if (!result.ok) {
      return errorResponse("importRowsInvalid", {
        errors: result.existingCodes.map((c) => ({
          row: c.row,
          field: "unit_code",
          message: "Código ya existe en esta copropiedad",
        })),
      });
    }
    return Response.json({ inserted: result.inserted }, { status: 201 });
  } catch (err) {
    return writeErrorResponse(err);
  }
}

/** GET /v1/coefficients/current: latest published version with its values and sum. */
export async function handleGetCurrentCoefficients(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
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
    return writeErrorResponse(err);
  }
}
