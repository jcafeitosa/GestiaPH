// Pure rules of M23 patrimonio y activos (docs/specs/modulos/M23-patrimonio.md §3, §4, §5.1). No I/O, so the same rules
// run in handlers, services and tests. Product copy is es-CO in the UI; identifiers and codes are English.
import { Role } from "../../auth/roles.ts";
import { ASSET_CATEGORIES, ASSET_STATUSES, type AssetCategory, type AssetStatus } from "../../db/schema.ts";

export { ASSET_CATEGORIES, ASSET_STATUSES };
export type { AssetCategory, AssetStatus };

/** Referential value label shown next to every value (RN-5). The value is never called depreciation or book value. */
export const VALUE_LABEL = "referencial";

/** D-10 (accepted by the owner, 2026-12-10): warranty alert 60 days before expiry, configurable. [DECIDIDO-CEO 2026-12-10, revogável] */
export const WARRANTY_ALERT_DAYS = 60;
/** D-10: maintenance alert when an asset enters `in_maintenance` at least 3 times in 12 months. [DECIDIDO-CEO 2026-12-10, revogável] */
export const RECURRING_MAINTENANCE_COUNT = 3;
export const RECURRING_MAINTENANCE_WINDOW_MONTHS = 12;

/**
 * `*_minor` values are integers in centavos of COP (pesos x 100): 150000000 is $1.500.000,00. Capped at the safe integer
 * range, the JSON number limit used by the contracts.
 */
export const MAX_MINOR_UNITS = Number.MAX_SAFE_INTEGER;
export const MAX_USEFUL_LIFE_MONTHS = 1200;

export const ASSET_CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,31}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---- role matrix (§3, cell by cell) -------------------------------------------------------------------------------------

export type Capability =
  | "view"
  | "value"
  | "create"
  | "edit"
  | "changeStatus"
  | "decommission"
  | "history"
  | "linkWork"
  | "linkDocument"
  | "alerts"
  | "report"
  | "export";

/**
 * Capability per role. Rows follow the spec matrix:
 * - admin_ph: everything.
 * - staff (jefe de mantenimiento, D-9: no own role yet): list and detail, status only, history, link work orders, alerts.
 * - accountant: read-only list, value, history and report, plus the inventory export (for M13 and the assembly).
 * - presidente_consejo, consejero: the summary report only (value totals, status counts), no asset list or history.
 * - porteria, residente, copropietario, and every other role: no access (Q-6 and D-12 resolved as "no" until CSO and CTO decide).
 * director, secretario_consejo, tesorero_consejo and revisor_fiscal are not in the spec matrix, so they get no access here.
 */
const CAPABILITY_ROLES: Record<Capability, readonly string[]> = {
  view: [Role.ADMIN_PH, Role.STAFF, Role.ACCOUNTANT],
  value: [Role.ADMIN_PH, Role.ACCOUNTANT],
  create: [Role.ADMIN_PH],
  edit: [Role.ADMIN_PH],
  changeStatus: [Role.ADMIN_PH, Role.STAFF],
  decommission: [Role.ADMIN_PH],
  history: [Role.ADMIN_PH, Role.STAFF, Role.ACCOUNTANT],
  linkWork: [Role.ADMIN_PH, Role.STAFF],
  linkDocument: [Role.ADMIN_PH],
  alerts: [Role.ADMIN_PH, Role.STAFF],
  report: [Role.ADMIN_PH, Role.ACCOUNTANT, Role.PRESIDENTE_CONSEJO, Role.CONSEJERO],
  export: [Role.ADMIN_PH, Role.ACCOUNTANT],
};

/** Roles that hold the capability. Used by handlers, by the OpenAPI catalog and by the role tests. */
export function rolesFor(capability: Capability): readonly string[] {
  return CAPABILITY_ROLES[capability];
}

export function can(roles: readonly string[], capability: Capability): boolean {
  return roles.some((r) => CAPABILITY_ROLES[capability].includes(r));
}

/** True when the caller holds at least one M23 capability. Anyone else is refused before any row is read. */
export function hasAnyPatrimonioRole(roles: readonly string[]): boolean {
  return roles.some((r) => Object.values(CAPABILITY_ROLES).some((list) => list.includes(r)));
}

// ---- state machine (RN-3, §5.1) ---------------------------------------------------------------------------------------------

/**
 * Edges between the operating states. `decommissioned` is reached only through the decommission action (D-3), never through
 * a status edit, and it is terminal: a decommissioned asset does not come back and is not a candidate for new work (RN-3).
 */
const STATUS_EDGES: Record<AssetStatus, readonly AssetStatus[]> = {
  operational: ["in_maintenance", "out_of_service"],
  in_maintenance: ["operational", "out_of_service"],
  out_of_service: ["operational", "in_maintenance"],
  decommissioned: [],
};

/** Target status for an edit, or null when the edge does not exist. Same-status edits are handled by the caller as no-ops. */
export function nextAssetStatus(from: AssetStatus, to: AssetStatus): AssetStatus | null {
  if (to === "decommissioned") return null;
  return STATUS_EDGES[from].includes(to) ? to : null;
}

export function canDecommission(from: AssetStatus): boolean {
  return from !== "decommissioned";
}

/** An asset in `decommissioned` takes no edits and no new work links (RN-3, T-2). */
export function isAssignable(status: AssetStatus): boolean {
  return status !== "decommissioned";
}

/** Status labels for the UI, es-CO. D-8: the state is `in_maintenance`; "En reparación" is only a label alias, not a state. */
export const STATUS_LABEL_ES_CO: Record<AssetStatus, string> = {
  operational: "Operativo",
  in_maintenance: "En mantenimiento",
  out_of_service: "Fuera de servicio",
  decommissioned: "Baja",
};

// ---- input validation ---------------------------------------------------------------------------------------------------------

export type Validation<T> = { ok: true; value: T } | { ok: false; field: string };

function fail(field: string): { ok: false; field: string } {
  return { ok: false, field };
}

export function normalizeText(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim().replace(/\s+/g, " ");
  return t.length >= min && t.length <= max ? t : null;
}

export function isIsoDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Adds whole days to an ISO date (UTC arithmetic, no time zone). Used for the warranty alert window. */
export function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Calendar day of the coproperty in Colombia (M23 §8.1, M5). Alerts count days from this date, never from the DB clock. */
export const ASSET_TIME_ZONE = "America/Bogota";
const BOGOTA_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: ASSET_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** ISO date (yyyy-mm-dd) of `now` in America/Bogota. Fixed UTC-5 in Colombia, so 20:00 Bogota is already the next UTC day. */
export function bogotaIsoDate(now: Date): string {
  return BOGOTA_DAY.format(now);
}

function optionalDate(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined) return { ok: true, value: null };
  if (value === null) return { ok: true, value: null };
  if (typeof value === "string" && isIsoDate(value)) return { ok: true, value };
  return { ok: false };
}

function optionalMinor(value: unknown): { ok: true; value: number | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_MINOR_UNITS) return { ok: true, value };
  return { ok: false };
}

function optionalUsefulLife(value: unknown): { ok: true; value: number | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_USEFUL_LIFE_MONTHS) return { ok: true, value };
  return { ok: false };
}

function optionalUuid(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value === "string" && UUID_RE.test(value)) return { ok: true, value: value.toLowerCase() };
  return { ok: false };
}

export type AssetFields = {
  name: string;
  category: AssetCategory;
  locationZone: string;
  installDate: string | null;
  warrantyUntil: string | null;
  acquisitionValueMinor: number | null;
  usefulLifeMonths: number | null;
  valueRefMinor: number | null;
  responsibleStaffId: string | null;
  vendorId: string | null;
};

export type NewAsset = AssetFields & { assetCode: string };

/** Dates are checked against each other after the merge with the stored row (see datesInOrder). */
export function datesInOrder(installDate: string | null, warrantyUntil: string | null): boolean {
  return installDate === null || warrantyUntil === null || warrantyUntil >= installDate;
}

export function parseNewAsset(body: Record<string, unknown>): Validation<NewAsset> {
  const code = typeof body.asset_code === "string" ? body.asset_code.trim().toUpperCase() : "";
  if (!ASSET_CODE_RE.test(code)) return fail("asset_code");
  const name = normalizeText(body.name, 1, 120);
  if (!name) return fail("name");
  if (typeof body.category !== "string" || !(ASSET_CATEGORIES as readonly string[]).includes(body.category)) return fail("category");
  const zone = normalizeText(body.location_zone, 1, 120);
  if (!zone) return fail("location_zone");
  const install = optionalDate(body.install_date);
  if (!install.ok) return fail("install_date");
  const warranty = optionalDate(body.warranty_until);
  if (!warranty.ok) return fail("warranty_until");
  if (!datesInOrder(install.value, warranty.value)) return fail("warranty_until");
  const acquisition = optionalMinor(body.acquisition_value_minor);
  if (!acquisition.ok) return fail("acquisition_value_minor");
  const life = optionalUsefulLife(body.useful_life_months);
  if (!life.ok) return fail("useful_life_months");
  const valueRef = optionalMinor(body.value_ref_minor);
  if (!valueRef.ok) return fail("value_ref_minor");
  const responsible = optionalUuid(body.responsible_staff_id);
  if (!responsible.ok) return fail("responsible_staff_id");
  const vendor = optionalUuid(body.vendor_id);
  if (!vendor.ok) return fail("vendor_id");
  return {
    ok: true,
    value: {
      assetCode: code,
      name,
      category: body.category as AssetCategory,
      locationZone: zone,
      installDate: install.value,
      warrantyUntil: warranty.value,
      acquisitionValueMinor: acquisition.value,
      usefulLifeMonths: life.value,
      valueRefMinor: valueRef.value,
      responsibleStaffId: responsible.value,
      vendorId: vendor.value,
    },
  };
}

/** Editable fields, grouped by the kind of change they record in asset_activity. `status` is handled apart. */
export const EDITABLE_FIELDS = [
  "name",
  "category",
  "location_zone",
  "install_date",
  "warranty_until",
  "acquisition_value_minor",
  "useful_life_months",
  "value_ref_minor",
  "responsible_staff_id",
  "vendor_id",
  "status",
] as const;
export type EditableField = (typeof EDITABLE_FIELDS)[number];

/** Fields that carry a value and therefore need the `value` capability (CRITICAL in the critical-actions inventory). */
export const VALUE_FIELDS: readonly EditableField[] = ["acquisition_value_minor", "useful_life_months", "value_ref_minor"];

/** The fields a staff member (status only) may send. */
export const STAFF_EDITABLE_FIELDS: readonly EditableField[] = ["status"];

export type AssetPatch = Partial<Omit<AssetFields, "responsibleStaffId" | "vendorId">> & {
  status?: AssetStatus;
  responsibleStaffId?: string | null;
  vendorId?: string | null;
};

export type ParsedPatch = { patch: AssetPatch; keys: EditableField[] };

/**
 * Parses a PATCH body. Only the keys present are returned; an absent key means "unchanged", null clears an optional field.
 * `decommissioned` is refused here: baja has its own route with its own rules (D-3).
 */
export function parseAssetPatch(body: Record<string, unknown>): Validation<ParsedPatch> {
  const keys = Object.keys(body);
  if (keys.length === 0) return fail("body");
  const patch: AssetPatch = {};
  const used: EditableField[] = [];
  for (const key of keys) {
    if (!(EDITABLE_FIELDS as readonly string[]).includes(key)) return fail(key);
    used.push(key as EditableField);
    const raw = body[key];
    switch (key as EditableField) {
      case "name": {
        const v = normalizeText(raw, 1, 120);
        if (!v) return fail("name");
        patch.name = v;
        break;
      }
      case "category": {
        if (typeof raw !== "string" || !(ASSET_CATEGORIES as readonly string[]).includes(raw)) return fail("category");
        patch.category = raw as AssetCategory;
        break;
      }
      case "location_zone": {
        const v = normalizeText(raw, 1, 120);
        if (!v) return fail("location_zone");
        patch.locationZone = v;
        break;
      }
      case "install_date": {
        const v = optionalDate(raw);
        if (!v.ok) return fail("install_date");
        patch.installDate = v.value;
        break;
      }
      case "warranty_until": {
        const v = optionalDate(raw);
        if (!v.ok) return fail("warranty_until");
        patch.warrantyUntil = v.value;
        break;
      }
      case "acquisition_value_minor": {
        const v = optionalMinor(raw);
        if (!v.ok) return fail("acquisition_value_minor");
        patch.acquisitionValueMinor = v.value;
        break;
      }
      case "useful_life_months": {
        const v = optionalUsefulLife(raw);
        if (!v.ok) return fail("useful_life_months");
        patch.usefulLifeMonths = v.value;
        break;
      }
      case "value_ref_minor": {
        const v = optionalMinor(raw);
        if (!v.ok) return fail("value_ref_minor");
        patch.valueRefMinor = v.value;
        break;
      }
      case "responsible_staff_id": {
        const v = optionalUuid(raw);
        if (!v.ok) return fail("responsible_staff_id");
        patch.responsibleStaffId = v.value;
        break;
      }
      case "vendor_id": {
        const v = optionalUuid(raw);
        if (!v.ok) return fail("vendor_id");
        patch.vendorId = v.value;
        break;
      }
      case "status": {
        if (typeof raw !== "string" || !(ASSET_STATUSES as readonly string[]).includes(raw) || raw === "decommissioned") {
          return fail("status");
        }
        patch.status = raw as AssetStatus;
        break;
      }
    }
  }
  return { ok: true, value: { patch, keys: used } };
}

export type Decommission = { reason: string; councilApprovalId: string | null };

export function parseDecommission(body: Record<string, unknown>): Validation<Decommission> {
  const reason = normalizeText(body.reason, 3, 500);
  if (!reason) return fail("reason");
  let councilApprovalId: string | null = null;
  if (body.council_approval_id !== undefined && body.council_approval_id !== null) {
    if (typeof body.council_approval_id !== "string" || body.council_approval_id.length < 1 || body.council_approval_id.length > 64) {
      return fail("council_approval_id");
    }
    councilApprovalId = body.council_approval_id;
  }
  return { ok: true, value: { reason, councilApprovalId } };
}

export function parseWorkLink(body: Record<string, unknown>): Validation<{ workTaskId: string }> {
  if (typeof body.work_task_id !== "string" || body.work_task_id.trim().length < 1 || body.work_task_id.length > 64) {
    return fail("work_task_id");
  }
  return { ok: true, value: { workTaskId: body.work_task_id.trim() } };
}

export function parseDocumentLink(body: Record<string, unknown>): Validation<{ documentAssetId: string }> {
  if (typeof body.document_asset_id !== "string" || !UUID_RE.test(body.document_asset_id)) return fail("document_asset_id");
  return { ok: true, value: { documentAssetId: body.document_asset_id.toLowerCase() } };
}

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

// ---- export -------------------------------------------------------------------------------------------------------------------------

/** CSV cell. Quotes when needed and neutralises spreadsheet formulas (a cell starting with = + - @ or a tab is prefixed). */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const EXPORT_COLUMNS_BASE = [
  "asset_code",
  "name",
  "category",
  "location_zone",
  "status",
  "install_date",
  "warranty_until",
  "responsible_staff_id",
  "vendor_id",
  "decommissioned_at",
] as const;

export const EXPORT_COLUMNS_VALUE = ["value_label", "value_ref_minor", "acquisition_value_minor", "useful_life_months", "currency_code"] as const;
