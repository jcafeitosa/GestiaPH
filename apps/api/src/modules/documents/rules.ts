// Pure rules of M16 (docs/specs/modulos/M16-documentos-contratos.md §3, §4): role matrix, state machine, upload limits.
// No I/O here, so the same rules run in handlers, services and tests.
import { Role } from "../../auth/roles.ts";
import {
	DOCUMENT_CATEGORIES,
	DOCUMENT_STATUSES,
	type DocumentCategory,
	type DocumentStatus,
} from "../../db/schema.ts";

export type { DocumentCategory, DocumentStatus };
export { DOCUMENT_CATEGORIES, DOCUMENT_STATUSES };

/** Product value, no legal source (M16 D-5): [DECIDIDO-CEO 2026-12-10, revogável]. */
export const DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;
/** Lifetime of a signed download URL. Short on purpose: the URL is a bearer capability (M16 §8, performance). */
export const DOWNLOAD_URL_TTL_SECONDS = 120;

/** MIME allow-list (M16 §6 415). Extension of the list is a product decision, [DECIDIDO-CEO 2026-12-10, revogável]. */
export const DOCUMENT_MIME_TYPES = [
	"application/pdf",
	"image/png",
	"image/jpeg",
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;

export function isDocumentMimeType(value: string): boolean {
	return (DOCUMENT_MIME_TYPES as readonly string[]).includes(value);
}

export function isDocumentCategory(value: unknown): value is DocumentCategory {
	return (
		typeof value === "string" &&
		(DOCUMENT_CATEGORIES as readonly string[]).includes(value)
	);
}

// ---- role matrix (§3) ------------------------------------------------------------------------------------------------

type Capability = "view" | "edit" | "approve" | "publish" | "archive" | "log";

const RESIDENT_ROLES: readonly string[] = [Role.RESIDENTE, Role.COPROPIETARIO];
const NO_ACCESS: readonly string[] = [Role.PORTERIA, Role.STAFF];

/**
 * Category access per role (§3). `V` = view, `E` = edit draft. LEG needs `admin_ph` delegation (Q-8: delegation not
 * modelled yet, so `admin_ph` sees LEG as a [DECIDIDO-CEO 2026-12-10, revogável] default: the director delegates by
 * default, and revoking is a role change). The rows below mirror the spec table cell by cell.
 */
const CATEGORY_ACCESS: Record<
	string,
	Partial<Record<DocumentCategory, readonly ("V" | "E")[]>>
> = (() => {
	const general = ["GOV", "REG", "PRV", "INS", "SST"] as const;
	const all = (v: readonly ("V" | "E")[], cats: readonly DocumentCategory[]) =>
		Object.fromEntries(cats.map((c) => [c, v])) as Partial<
			Record<DocumentCategory, readonly ("V" | "E")[]>
		>;
	return {
		[Role.ADMIN_PH]: { ...all(["V", "E"], general), LEG: ["V"], FIN: ["V"] },
		[Role.DIRECTOR]: { ...all(["V"], general), LEG: ["V"], FIN: ["V"] },
		[Role.ACCOUNTANT]: { ...all(["V"], general), FIN: ["V", "E"] },
		[Role.PRESIDENTE_CONSEJO]: {
			...all(["V"], general),
			LEG: ["V"],
			FIN: ["V"],
		},
		[Role.CONSEJERO]: { ...all(["V"], general), LEG: ["V"] },
		[Role.TESORERO_CONSEJO]: { ...all(["V"], general), FIN: ["V"] },
		[Role.SECRETARIO_CONSEJO]: { ...all(["V", "E"], general), LEG: ["V"] },
		[Role.REVISOR_FISCAL]: { ...all(["V"], general), FIN: ["V"] },
	};
})();

export function isResident(roles: readonly string[]): boolean {
	return roles.some((r) => RESIDENT_ROLES.includes(r));
}

/** True when the roles hold no document capability at all (porteria, staff, or only unknown roles). */
export function hasNoDocumentAccess(roles: readonly string[]): boolean {
	if (roles.length === 0) return true;
	return roles.every(
		(r) =>
			NO_ACCESS.includes(r) ||
			(!(r in CATEGORY_ACCESS) && !RESIDENT_ROLES.includes(r)),
	);
}

/** Categories the roles may view in staff mode (non-resident). Residents see published assets only, any category but LEG. */
export function viewableCategories(
	roles: readonly string[],
): DocumentCategory[] {
	const set = new Set<DocumentCategory>();
	for (const r of roles) {
		const row = CATEGORY_ACCESS[r];
		if (!row) continue;
		for (const c of DOCUMENT_CATEGORIES) if (row[c]?.includes("V")) set.add(c);
	}
	return [...set];
}

export function editableCategories(
	roles: readonly string[],
): DocumentCategory[] {
	const set = new Set<DocumentCategory>();
	for (const r of roles) {
		const row = CATEGORY_ACCESS[r];
		if (!row) continue;
		for (const c of DOCUMENT_CATEGORIES) if (row[c]?.includes("E")) set.add(c);
	}
	return [...set];
}

/** Categories a resident may read once published. LEG and FIN stay internal (§3: residents see GOV/REG/PRV/INS/SST column only). */
export const RESIDENT_CATEGORIES: readonly DocumentCategory[] = [
	"GOV",
	"REG",
	"PRV",
	"INS",
	"SST",
];

const ACTION_ROLES: Record<
	Exclude<Capability, "view" | "edit">,
	readonly string[]
> = {
	approve: [Role.CONSEJERO, Role.PRESIDENTE_CONSEJO, Role.TESORERO_CONSEJO],
	publish: [Role.SECRETARIO_CONSEJO, Role.DIRECTOR, Role.ADMIN_PH],
	archive: [Role.DIRECTOR, Role.ADMIN_PH],
	log: [Role.DIRECTOR, Role.REVISOR_FISCAL],
};

export function canDo(
	roles: readonly string[],
	capability: "approve" | "publish" | "archive" | "log",
): boolean {
	return roles.some((r) => ACTION_ROLES[capability].includes(r));
}

/**
 * Approval by category (§3 "A em FIN"): `presidente_consejo` and `consejero` approve any category;
 * `tesorero_consejo` approves FIN only. Other roles cannot approve at all.
 */
export function canApproveCategory(
	roles: readonly string[],
	category: DocumentCategory,
): boolean {
	if (
		roles.some(
			(r) => r === Role.CONSEJERO || r === Role.PRESIDENTE_CONSEJO,
		)
	)
		return true;
	return roles.includes(Role.TESORERO_CONSEJO) && category === "FIN";
}

/** Upload, new version and submit-review: `admin_ph` and `secretario_consejo`, plus `accountant` for FIN (§3 "E em FIN"). */
export function canEditCategory(
	roles: readonly string[],
	category: DocumentCategory,
): boolean {
	return editableCategories(roles).includes(category);
}

/** Read access to one asset: staff by category, residents only for published assets of resident categories. */
export function canViewAsset(
	roles: readonly string[],
	category: DocumentCategory,
	status: DocumentStatus,
): boolean {
	if (viewableCategories(roles).includes(category)) return true;
	return (
		isResident(roles) &&
		status === "published" &&
		RESIDENT_CATEGORIES.includes(category)
	);
}

// ---- state machine (RN-2) ------------------------------------------------------------------------------------------------

export type DocumentAction =
	| "submit_review"
	| "return_draft"
	| "approve"
	| "publish"
	| "archive"
	| "new_version";

const TRANSITIONS: Record<
	DocumentAction,
	{ from: readonly DocumentStatus[]; to: DocumentStatus }
> = {
	submit_review: { from: ["draft"], to: "in_review" },
	return_draft: { from: ["in_review"], to: "draft" },
	approve: { from: ["in_review"], to: "approved" },
	publish: { from: ["approved"], to: "published" },
	// A new version re-opens the asset for review; the previous publication stays visible until the new one replaces it.
	new_version: {
		from: ["draft", "in_review", "approved", "published"],
		to: "draft",
	},
	archive: {
		from: ["draft", "in_review", "approved", "published", "superseded"],
		to: "archived",
	},
};

/** Next status for `action`, or null when RN-2 rejects the transition (409 INVALID_STATE_TRANSITION). */
export function nextStatus(
	from: DocumentStatus,
	action: DocumentAction,
): DocumentStatus | null {
	const rule = TRANSITIONS[action];
	return rule.from.includes(from) ? rule.to : null;
}

// ---- input validation -------------------------------------------------------------------------------------------------------

export const SHA256_HEX = /^[0-9a-f]{64}$/;
export const UUID_RE =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeTitle(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const t = value.trim().replace(/\s+/g, " ");
	return t.length >= 1 && t.length <= 200 ? t : null;
}
