// M16 pure rules (docs/specs/modulos/M16-documentos-contratos.md §3 role matrix, §4 RN-2 state machine, RN-1/§6 validation).
// No database: runs everywhere. The DB-backed counterparts live in documents-db.test.ts.
import { describe, expect, test } from "bun:test";
import {
	canApproveCategory,
	canDo,
	canEditCategory,
	canViewAsset,
	DOCUMENT_CATEGORIES,
	DOCUMENT_MAX_BYTES,
	DOCUMENT_MIME_TYPES,
	DOCUMENT_STATUSES,
	DOWNLOAD_URL_TTL_SECONDS,
	type DocumentAction,
	type DocumentCategory,
	type DocumentStatus,
	editableCategories,
	hasNoDocumentAccess,
	isDocumentCategory,
	isDocumentMimeType,
	nextStatus,
	normalizeTitle,
	RESIDENT_CATEGORIES,
	SHA256_HEX,
	UUID_RE,
	viewableCategories,
} from "./rules.ts";

// ---- §3 role matrix, cell by cell ---------------------------------------------------------------------------------------
// Columns follow the spec: GOV, REG, PRV, INS, SST (general), LEG, FIN. "V" = view, "E" = edit draft, "" = no access.
// The general columns share one cell in the spec ("GOV / REG / PRV / INS / SST"), so each general category gets the same letter.
const GENERAL = ["GOV", "REG", "PRV", "INS", "SST"] as const;

type Cells = { general: string; LEG: string; FIN: string };

const MATRIX: Record<string, Cells> = {
	admin_ph: { general: "VE", LEG: "V", FIN: "V" },
	director: { general: "V", LEG: "V", FIN: "V" },
	accountant: { general: "V", LEG: "", FIN: "VE" },
	presidente_consejo: { general: "V", LEG: "V", FIN: "V" },
	consejero: { general: "V", LEG: "V", FIN: "" },
	tesorero_consejo: { general: "V", LEG: "", FIN: "V" },
	secretario_consejo: { general: "VE", LEG: "V", FIN: "" },
	revisor_fiscal: { general: "V", LEG: "", FIN: "V" },
	porteria: { general: "", LEG: "", FIN: "" },
	staff: { general: "", LEG: "", FIN: "" },
	residente: { general: "", LEG: "", FIN: "" },
	copropietario: { general: "", LEG: "", FIN: "" },
};

function cellFor(role: string, category: DocumentCategory): string {
	const cells = MATRIX[role];
	if (!cells) throw new Error(`no matrix row for ${role}`);
	if (category === "LEG") return cells.LEG;
	if (category === "FIN") return cells.FIN;
	return cells.general;
}

describe("M16 §3 role matrix: view and edit cells", () => {
	for (const role of Object.keys(MATRIX)) {
		for (const category of DOCUMENT_CATEGORIES) {
			const expected = cellFor(role, category);
			test(`${role} x ${category} -> view=${expected.includes("V")} edit=${expected.includes("E")}`, () => {
				const view = viewableCategories([role]).includes(category);
				const edit = editableCategories([role]).includes(category);
				expect({ role, category, view, edit }).toEqual({
					role,
					category,
					view: expected.includes("V"),
					edit: expected.includes("E"),
				});
			});
		}
	}

	test("the general columns are the same for GOV, REG, PRV, INS and SST", () => {
		for (const role of Object.keys(MATRIX)) {
			const views = GENERAL.map((c) => viewableCategories([role]).includes(c));
			expect(new Set(views).size).toBe(1);
		}
	});

	test("canEditCategory agrees with the E cells (upload, version, submit-review gate)", () => {
		for (const role of Object.keys(MATRIX)) {
			for (const category of DOCUMENT_CATEGORIES) {
				expect(canEditCategory([role], category)).toBe(
					cellFor(role, category).includes("E"),
				);
			}
		}
	});

	test("admin_ph and secretario_consejo are the only roles with edit rights on general categories", () => {
		const editors = Object.keys(MATRIX).filter((r) =>
			cellFor(r, "GOV").includes("E"),
		);
		expect(editors.sort()).toEqual(["admin_ph", "secretario_consejo"]);
	});

	test("admin_ph delegation of LEG is modelled as the default view (Q-8, documented in rules.ts)", () => {
		expect(viewableCategories(["admin_ph"])).toContain("LEG");
		expect(canEditCategory(["admin_ph"], "LEG")).toBe(false);
	});

	test("multiple roles combine: the union of their cells", () => {
		expect(canEditCategory(["consejero", "accountant"], "FIN")).toBe(true);
		expect(
			canViewAsset(["consejero", "tesorero_consejo"], "FIN", "draft"),
		).toBe(true);
		expect(canViewAsset(["consejero"], "FIN", "draft")).toBe(false);
	});
});

describe("M16 §3 residents: published only, general categories only", () => {
	for (const role of ["residente", "copropietario"]) {
		test(`${role} sees a published general asset`, () => {
			for (const category of GENERAL)
				expect(canViewAsset([role], category, "published")).toBe(true);
		});
		test(`${role} does not see a draft, in_review, approved, superseded or archived asset`, () => {
			const hidden: DocumentStatus[] = [
				"draft",
				"in_review",
				"approved",
				"superseded",
				"archived",
			];
			for (const status of hidden)
				expect(canViewAsset([role], "GOV", status)).toBe(false);
		});
		test(`${role} never sees LEG or FIN, even published`, () => {
			expect(canViewAsset([role], "LEG", "published")).toBe(false);
			expect(canViewAsset([role], "FIN", "published")).toBe(false);
		});
	}

	test("RESIDENT_CATEGORIES is exactly the general columns", () => {
		expect([...RESIDENT_CATEGORIES].sort()).toEqual([...GENERAL].sort());
	});
});

describe("M16 §3 actions: approve, publish, archive, log", () => {
	const ALL_ROLES = [
		"platform_operator",
		"director",
		"admin_ph",
		"accountant",
		"presidente_consejo",
		"consejero",
		"tesorero_consejo",
		"secretario_consejo",
		"revisor_fiscal",
		"porteria",
		"staff",
		"residente",
		"copropietario",
	];
	const EXPECTED: Record<"approve" | "publish" | "archive" | "log", string[]> =
		{
			approve: ["presidente_consejo", "consejero", "tesorero_consejo"],
			publish: ["admin_ph", "director", "secretario_consejo"],
			archive: ["admin_ph", "director"],
			log: ["director", "revisor_fiscal"],
		};
	for (const capability of ["approve", "publish", "archive", "log"] as const) {
		test(`canDo(${capability}) is true exactly for ${EXPECTED[capability].join(", ")}`, () => {
			const allowed = ALL_ROLES.filter((r) => canDo([r], capability));
			expect(allowed.sort()).toEqual([...EXPECTED[capability]].sort());
		});
	}

	// Spec §3 "A em FIN": canApproveCategory is the rule handleApprove enforces (403 forbidden_role outside it).
	test("tesorero_consejo approves only FIN; presidente_consejo and consejero approve any category", () => {
		expect(canApproveCategory(["tesorero_consejo"], "FIN")).toBe(true);
		expect(canApproveCategory(["tesorero_consejo", "consejero"], "GOV")).toBe(true);
		for (const category of DOCUMENT_CATEGORIES) {
			if (category !== "FIN")
				expect(canApproveCategory(["tesorero_consejo"], category)).toBe(false);
			expect(canApproveCategory(["presidente_consejo"], category)).toBe(true);
			expect(canApproveCategory(["consejero"], category)).toBe(true);
		}
		for (const role of [
			"admin_ph",
			"director",
			"accountant",
			"secretario_consejo",
			"revisor_fiscal",
		])
			expect(canApproveCategory([role], "FIN")).toBe(false);
	});
	for (const category of [...GENERAL, "LEG", "FIN"] as const) {
		test(`director cannot edit drafts in ${category}`, () => {
			expect(canEditCategory(["director"], category)).toBe(false);
		});
	}

	test("admin_ph does not sign as consejo (§3 regra: approval only by the council)", () => {
		expect(canDo(["admin_ph"], "approve")).toBe(false);
	});

	test("accountant cannot publish or archive, even on FIN", () => {
		expect(canDo(["accountant"], "publish")).toBe(false);
		expect(canDo(["accountant"], "archive")).toBe(false);
	});

	test("hasNoDocumentAccess: porteria and staff, empty and unknown role lists have no document capability", () => {
		expect(hasNoDocumentAccess(["porteria"])).toBe(true);
		expect(hasNoDocumentAccess(["staff"])).toBe(true);
		expect(hasNoDocumentAccess([])).toBe(true);
		expect(hasNoDocumentAccess(["unknown_role"])).toBe(true);
	});

	test("hasNoDocumentAccess is false for every staff role with a cell, and for residents (they read published assets)", () => {
		for (const role of Object.keys(MATRIX)) {
			const isResidentRole = role === "residente" || role === "copropietario";
			const hasCell =
				cellFor(role, "GOV") !== "" ||
				cellFor(role, "LEG") !== "" ||
				cellFor(role, "FIN") !== "";
			expect(hasNoDocumentAccess([role])).toBe(!(hasCell || isResidentRole));
		}
	});
});

// ---- RN-2 state machine ----------------------------------------------------------------------------------------------------

const ALL_ACTIONS: DocumentAction[] = [
	"submit_review",
	"return_draft",
	"approve",
	"publish",
	"archive",
	"new_version",
];

/** Expected target per (from, action). null = rejected with 409 INVALID_STATE_TRANSITION. */
const EXPECTED_NEXT: Record<
	DocumentStatus,
	Partial<Record<DocumentAction, DocumentStatus>>
> = {
	draft: {
		submit_review: "in_review",
		new_version: "draft",
		archive: "archived",
	},
	in_review: {
		return_draft: "draft",
		approve: "approved",
		new_version: "draft",
		archive: "archived",
	},
	approved: { publish: "published", new_version: "draft", archive: "archived" },
	published: { new_version: "draft", archive: "archived" },
	superseded: { archive: "archived" },
	archived: {},
};

describe("RN-2 state machine: every (status, action) pair", () => {
	for (const status of DOCUMENT_STATUSES) {
		for (const action of ALL_ACTIONS) {
			const expected = EXPECTED_NEXT[status][action] ?? null;
			test(`${status} --${action}--> ${expected ?? "REJECTED"}`, () => {
				expect(nextStatus(status, action)).toBe(expected);
			});
		}
	}

	test("publication only from approved (RN-2, §6 publish 409 when not approved)", () => {
		for (const status of DOCUMENT_STATUSES) {
			expect(nextStatus(status, "publish") === "published").toBe(
				status === "approved",
			);
		}
	});

	test("archived is terminal: no action leaves it", () => {
		for (const action of ALL_ACTIONS)
			expect(nextStatus("archived", action)).toBeNull();
	});

	test("T-3 (RN-2): published -> draft is rejected by every direct transition", () => {
		expect(nextStatus("published", "submit_review")).toBeNull();
		expect(nextStatus("published", "return_draft")).toBeNull();
		expect(nextStatus("published", "approve")).toBeNull();
		expect(nextStatus("published", "publish")).toBeNull();
	});

	// KNOWN DEVIATION (see the M16 report): spec T-3 says published -> draft returns 409, but rules.ts:130 lets a new
	// version move a published asset back to draft, and the spec's own §6 table only rejects versions on `archived`.
	// This test pins the current design so the deviation stays visible until the spec or the code is decided.
	test("KNOWN DEVIATION T-3: new_version from published moves the asset to draft (rules.ts:130)", () => {
		expect(nextStatus("published", "new_version")).toBe("draft");
	});

	test("statuses are the six of the spec data model (§5)", () => {
		expect([...DOCUMENT_STATUSES].sort()).toEqual([
			"approved",
			"archived",
			"draft",
			"in_review",
			"published",
			"superseded",
		]);
	});
});

// ---- input validation (RN-1 categories, §6 415 and 413 limits, RN-4 hash) ---------------------------------------------

describe("RN-1 categories", () => {
	test("the seven categories of RN-1 are the whole allow-list", () => {
		expect([...DOCUMENT_CATEGORIES].sort()).toEqual([
			"FIN",
			"GOV",
			"INS",
			"LEG",
			"PRV",
			"REG",
			"SST",
		]);
	});

	for (const c of ["GOV", "REG", "LEG", "FIN", "PRV", "INS", "SST"]) {
		test(`isDocumentCategory accepts ${c}`, () => {
			expect(isDocumentCategory(c)).toBe(true);
		});
	}

	for (const bad of [
		"gov",
		"LEG ",
		"",
		"XYZ",
		"ACTA",
		null,
		undefined,
		7,
		["GOV"],
	]) {
		test(`isDocumentCategory rejects ${JSON.stringify(bad)}`, () => {
			expect(isDocumentCategory(bad)).toBe(false);
		});
	}
});

describe("§6 MIME allow-list (415 UNSUPPORTED_MEDIA_TYPE)", () => {
	test("the allow-list is pdf, png, jpeg, docx and xlsx", () => {
		const expected: string[] = [
			"application/pdf",
			"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
			"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
			"image/jpeg",
			"image/png",
		];
		const actual: string[] = [...DOCUMENT_MIME_TYPES].sort();
		expect(actual).toEqual(expected.sort());
	});

	for (const ok of DOCUMENT_MIME_TYPES) {
		test(`accepts ${ok}`, () => {
			expect(isDocumentMimeType(ok)).toBe(true);
		});
	}

	for (const bad of [
		"text/html",
		"image/gif",
		"application/x-msdownload",
		"application/javascript",
		"application/pdf; charset=utf-8",
		"",
	]) {
		test(`rejects ${JSON.stringify(bad)}`, () => {
			expect(isDocumentMimeType(bad)).toBe(false);
		});
	}

	test("the check is case sensitive: the handler lowercases the declared type before calling it", () => {
		expect(isDocumentMimeType("APPLICATION/PDF")).toBe(false);
		expect(isDocumentMimeType("application/pdf")).toBe(true);
	});
});

describe("limits and identifiers", () => {
	test("upload limit is 25 MiB and download URLs live 120 seconds", () => {
		expect(DOCUMENT_MAX_BYTES).toBe(25 * 1024 * 1024);
		expect(DOWNLOAD_URL_TTL_SECONDS).toBe(120);
	});

	test("SHA256_HEX accepts 64 lowercase hex characters only", () => {
		expect(SHA256_HEX.test("a".repeat(64))).toBe(true);
		expect(SHA256_HEX.test("A".repeat(64))).toBe(false);
		expect(SHA256_HEX.test("a".repeat(63))).toBe(false);
		expect(SHA256_HEX.test("g".repeat(64))).toBe(false);
	});

	test("UUID_RE accepts a uuid and rejects traversal or short values", () => {
		expect(UUID_RE.test(crypto.randomUUID())).toBe(true);
		expect(UUID_RE.test("../../etc/passwd")).toBe(false);
		expect(UUID_RE.test("1234")).toBe(false);
	});

	test("normalizeTitle trims, collapses spaces and enforces 1..200 characters", () => {
		expect(normalizeTitle("  Acta   de\tasamblea  2026 ")).toBe(
			"Acta de asamblea 2026",
		);
		expect(normalizeTitle("   ")).toBeNull();
		expect(normalizeTitle("")).toBeNull();
		expect(normalizeTitle("a".repeat(200))).toHaveLength(200);
		expect(normalizeTitle("a".repeat(201))).toBeNull();
		expect(normalizeTitle(42)).toBeNull();
		expect(normalizeTitle(undefined)).toBeNull();
	});
});
