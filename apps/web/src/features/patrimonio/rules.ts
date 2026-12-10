// Client mirror of the M23 rules in apps/api/src/modules/patrimonio/rules.ts (role matrix, status edges, form checks).
// The API stays the authority: these helpers only decide what the UI shows and what is checked before a request.
import type { Role } from "../types.ts";

export const ASSET_CATEGORIES = [
  "vertical_transport",
  "hvac",
  "electrical",
  "hydraulic",
  "pumping",
  "furniture",
  "security_cctv",
  "fencing",
  "gym_equipment",
  "other",
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const ASSET_STATUSES = ["operational", "in_maintenance", "out_of_service", "decommissioned"] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

/** Statuses a user can pick in the status control. `decommissioned` has its own dialog (D-3). */
export const CHANGEABLE_STATUSES = ["operational", "in_maintenance", "out_of_service"] as const;
export type ChangeableStatus = (typeof CHANGEABLE_STATUSES)[number];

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

const CAPABILITY_ROLES: Record<Capability, readonly Role[]> = {
  view: ["admin_ph", "staff", "accountant"],
  value: ["admin_ph", "accountant"],
  create: ["admin_ph"],
  edit: ["admin_ph"],
  changeStatus: ["admin_ph", "staff"],
  decommission: ["admin_ph"],
  history: ["admin_ph", "staff", "accountant"],
  linkWork: ["admin_ph", "staff"],
  linkDocument: ["admin_ph"],
  alerts: ["admin_ph", "staff"],
  report: ["admin_ph", "accountant", "presidente_consejo", "consejero"],
  export: ["admin_ph", "accountant"],
};

export function rolesFor(capability: Capability): readonly Role[] {
  return CAPABILITY_ROLES[capability];
}

export function can(roles: readonly string[], capability: Capability): boolean {
  return roles.some((r) => (CAPABILITY_ROLES[capability] as readonly string[]).includes(r));
}

/** Allowed status moves, mirrors STATUS_EDGES in the API. Decommissioned is terminal and set only by the baja route. */
const STATUS_EDGES: Record<AssetStatus, readonly AssetStatus[]> = {
  operational: ["in_maintenance", "out_of_service"],
  in_maintenance: ["operational", "out_of_service"],
  out_of_service: ["operational", "in_maintenance"],
  decommissioned: [],
};

export function canMoveStatus(from: AssetStatus, to: AssetStatus): boolean {
  if (from === to) return false;
  return STATUS_EDGES[from].includes(to);
}

export function isDecommissioned(status: AssetStatus): boolean {
  return status === "decommissioned";
}

export const WARRANTY_ALERT_DAYS = 60;

// ---- form checks (same limits as the API schema) ---------------------------------------------------------------------

const ASSET_CODE = /^[A-Za-z0-9][A-Za-z0-9-]{1,31}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Pesos typed in a form: digits, optional decimal separator (`.` or `,`), up to 2 decimals (centavos). */
const PESOS_INPUT = /^(\d+)(?:[.,](\d{1,2}))?$/;

/**
 * Pesos typed by the user -> `*_minor` (centavos of COP, COP x 100). Parsed from the string, not multiplied as a float,
 * so "12,5" is exactly 1250. Returns null when the input is not a valid non-negative amount in the safe integer range.
 */
export function pesosToMinor(raw: string): number | null {
  const m = PESOS_INPUT.exec(raw.trim());
  if (!m) return null;
  const pesos = Number(m[1]);
  const cents = m[2] ? Number(m[2].padEnd(2, "0")) : 0;
  const minor = pesos * 100 + cents;
  return Number.isSafeInteger(minor) ? minor : null;
}

/** `*_minor` (centavos) -> the pesos string shown in a form field: "1500000" when whole, "1500000.50" otherwise. */
export function minorToPesosInput(minor: number): string {
  const pesos = Math.trunc(minor / 100);
  const cents = minor - pesos * 100;
  return cents === 0 ? String(pesos) : `${pesos}.${String(cents).padStart(2, "0")}`;
}

export type AssetDraft = {
  asset_code: string;
  name: string;
  category: AssetCategory | "";
  location_zone: string;
  install_date: string;
  warranty_until: string;
  acquisition_value_minor: string;
  useful_life_months: string;
  value_ref_minor: string;
  responsible_staff_id: string;
  vendor_id: string;
};

export type DraftErrors = Partial<Record<keyof AssetDraft, "code" | "name" | "zone" | "category" | "date" | "warranty" | "minor" | "life" | "uuid">>;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function validateDraft(draft: AssetDraft, options: { requireCode: boolean }): DraftErrors {
  const errors: DraftErrors = {};
  if (options.requireCode && !ASSET_CODE.test(draft.asset_code.trim())) errors.asset_code = "code";
  const name = draft.name.trim();
  if (name.length < 1 || name.length > 120) errors.name = "name";
  const zone = draft.location_zone.trim();
  if (zone.length < 1 || zone.length > 120) errors.location_zone = "zone";
  if (options.requireCode && !draft.category) errors.category = "category";
  for (const key of ["install_date", "warranty_until"] as const) {
    if (draft[key] && !isIsoDate(draft[key])) errors[key] = "date";
  }
  if (draft.install_date && draft.warranty_until && isIsoDate(draft.install_date) && isIsoDate(draft.warranty_until)) {
    if (draft.warranty_until < draft.install_date) errors.warranty_until = "warranty";
  }
  for (const key of ["acquisition_value_minor", "value_ref_minor"] as const) {
    const raw = draft[key].trim();
    if (raw && pesosToMinor(raw) === null) errors[key] = "minor";
  }
  const life = draft.useful_life_months.trim();
  if (life) {
    const n = Number(life);
    if (!/^\d+$/.test(life) || n < 1 || n > 1200) errors.useful_life_months = "life";
  }
  for (const key of ["responsible_staff_id", "vendor_id"] as const) {
    if (draft[key].trim() && !UUID.test(draft[key].trim())) errors[key] = "uuid";
  }
  return errors;
}

export function hasErrors(errors: DraftErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function isDecommissionReasonValid(reason: string): boolean {
  const n = reason.trim().length;
  return n >= 3 && n <= 500;
}

export function isLinkIdValid(value: string): boolean {
  return value.trim().length > 0 && value.trim().length <= 64;
}
