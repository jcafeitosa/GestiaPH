// Client mirror of the M16 rules in apps/api/src/modules/documents/rules.ts (spec §3 role matrix, RN-2 state machine).
// The API stays the authority: these helpers only decide what the UI shows. Keep them in sync with rules.ts.
import type { Role } from "../types.ts";

export const DOCUMENT_CATEGORIES = ["GOV", "REG", "LEG", "FIN", "PRV", "INS", "SST"] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_STATUSES = ["draft", "in_review", "approved", "published", "superseded", "archived"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

/** Product value (M16 D-5). The API enforces the same limit. */
export const DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;

/** MIME allow-list, mirrors the API. Used for the `accept` attribute and the client-side check. */
export const DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;

/** Categories a resident may read once published (M16 §3). LEG and FIN stay internal. */
export const RESIDENT_CATEGORIES: readonly DocumentCategory[] = ["GOV", "REG", "PRV", "INS", "SST"];

/** Roles that open the staff library at /documentos. Residents and porteria/staff are not listed. */
export const STAFF_DOCUMENT_ROLES: readonly Role[] = [
  "admin_ph",
  "director",
  "accountant",
  "presidente_consejo",
  "consejero",
  "tesorero_consejo",
  "secretario_consejo",
  "revisor_fiscal",
];

export const RESIDENT_ROLES: readonly Role[] = ["residente", "copropietario"];

type Access = "V" | "E";

const GENERAL: readonly DocumentCategory[] = ["GOV", "REG", "PRV", "INS", "SST"];

function access(
  general: readonly Access[],
  extra: Partial<Record<DocumentCategory, readonly Access[]>> = {},
): Partial<Record<DocumentCategory, readonly Access[]>> {
  const base: Partial<Record<DocumentCategory, readonly Access[]>> = {};
  for (const c of GENERAL) base[c] = general;
  return { ...base, ...extra };
}

/** Row per role, mirroring the API table cell by cell. Missing category = no access. */
const CATEGORY_ACCESS: Partial<Record<Role, Partial<Record<DocumentCategory, readonly Access[]>>>> = {
  admin_ph: access(["V", "E"], { LEG: ["V"], FIN: ["V"] }),
  director: access(["V"], { LEG: ["V"], FIN: ["V"] }),
  accountant: access(["V"], { FIN: ["V", "E"] }),
  presidente_consejo: access(["V"], { LEG: ["V"], FIN: ["V"] }),
  consejero: access(["V"], { LEG: ["V"] }),
  tesorero_consejo: access(["V"], { FIN: ["V"] }),
  secretario_consejo: access(["V", "E"], { LEG: ["V"] }),
  revisor_fiscal: access(["V"], { FIN: ["V"] }),
};

export function isResidentRole(roles: readonly Role[]): boolean {
  return roles.some((r) => RESIDENT_ROLES.includes(r));
}

export function viewableCategories(roles: readonly Role[]): DocumentCategory[] {
  const set = new Set<DocumentCategory>();
  for (const r of roles) {
    const row = CATEGORY_ACCESS[r];
    if (!row) continue;
    for (const c of DOCUMENT_CATEGORIES) if (row[c]?.includes("V")) set.add(c);
  }
  return DOCUMENT_CATEGORIES.filter((c) => set.has(c));
}

export function editableCategories(roles: readonly Role[]): DocumentCategory[] {
  const set = new Set<DocumentCategory>();
  for (const r of roles) {
    const row = CATEGORY_ACCESS[r];
    if (!row) continue;
    for (const c of DOCUMENT_CATEGORIES) if (row[c]?.includes("E")) set.add(c);
  }
  return DOCUMENT_CATEGORIES.filter((c) => set.has(c));
}

/** True when the roles can open the staff library (at least one viewable category). */
export function hasStaffDocumentAccess(roles: readonly Role[]): boolean {
  return viewableCategories(roles).length > 0;
}

const ACTION_ROLES = {
  approve: ["consejero", "presidente_consejo", "tesorero_consejo"],
  publish: ["secretario_consejo", "director", "admin_ph"],
  archive: ["director", "admin_ph"],
  log: ["director", "revisor_fiscal"],
} as const satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof ACTION_ROLES;

export function canDo(roles: readonly Role[], capability: Capability): boolean {
  return roles.some((r) => (ACTION_ROLES[capability] as readonly Role[]).includes(r));
}

export function canViewAccessLog(roles: readonly Role[]): boolean {
  return canDo(roles, "log");
}

/** Only admin_ph may ask for signatures (M16 §6). The gate is closed, so the UI shows it disabled. */
export function canRequestSignature(roles: readonly Role[]): boolean {
  return roles.includes("admin_ph");
}

export type AssetAction = "submit_review" | "return_draft" | "approve" | "publish" | "archive" | "new_version";

/** Which states accept each action (RN-2). Mirrors TRANSITIONS in the API rules. */
const STATE_ACTIONS: Record<AssetAction, readonly DocumentStatus[]> = {
  submit_review: ["draft"],
  return_draft: ["in_review"],
  approve: ["in_review"],
  publish: ["approved"],
  new_version: ["draft", "in_review", "approved", "published"],
  archive: ["draft", "in_review", "approved", "published", "superseded"],
};

export type AvailableAction = { action: AssetAction; enabled: boolean };

/**
 * Actions the roles may use on an asset. Actions the role cannot perform are left out (hidden).
 * Actions the role may perform but the current state does not allow come back with `enabled: false`.
 */
export function assetActions(roles: readonly Role[], asset: { category: DocumentCategory; status: DocumentStatus }): AvailableAction[] {
  const editable = editableCategories(roles).includes(asset.category);
  const byRole: Record<AssetAction, boolean> = {
    submit_review: editable,
    return_draft: editable,
    new_version: editable,
    approve: canDo(roles, "approve"),
    publish: canDo(roles, "publish"),
    archive: canDo(roles, "archive"),
  };
  const order: AssetAction[] = ["submit_review", "return_draft", "approve", "publish", "new_version", "archive"];
  return order
    .filter((action) => byRole[action])
    .map((action) => ({ action, enabled: STATE_ACTIONS[action].includes(asset.status) }));
}

/** Download: staff by viewable category; residents only for published assets of resident categories. */
export function canDownloadAsset(roles: readonly Role[], asset: { category: DocumentCategory; status: DocumentStatus }): boolean {
  if (viewableCategories(roles).includes(asset.category)) return true;
  return isResidentRole(roles) && asset.status === "published" && RESIDENT_CATEGORIES.includes(asset.category);
}

/** Client-side file check mirrored from the API: type allow-list and size limit. Returns an es-CO key or null. */
export function fileProblem(file: { type: string; size: number }): "empty" | "too_large" | "type" | null {
  if (file.size === 0) return "empty";
  if (file.size > DOCUMENT_MAX_BYTES) return "too_large";
  if (!(DOCUMENT_MIME_TYPES as readonly string[]).includes(file.type)) return "type";
  return null;
}

export function normalizeTitle(value: string): string | null {
  const t = value.trim().replace(/\s+/g, " ");
  return t.length >= 1 && t.length <= 200 ? t : null;
}
