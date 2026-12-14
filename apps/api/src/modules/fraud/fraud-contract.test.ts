// M53 contracts, OpenAPI catalog and critical-actions registry. Also a drift check: the enum lists in packages/contracts must
// equal the lists in the migration's CHECK constraints, so the contract and the table cannot disagree.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	FRAUD_ACT_TYPES,
	FRAUD_AI_STATUSES,
	FRAUD_HOLD_STATUSES,
	FRAUD_SUBJECT_TYPES,
	fraudAssessmentBodySchema,
	fraudAssessmentResponseSchema,
	fraudHoldRejectBodySchema,
	fraudHoldReleaseBodySchema,
	fraudHoldSchema,
} from "@gestiaph/contracts/fraud";
import { ROUTE_CATALOG } from "../../openapi/catalog.ts";
import {
	CRITICAL_ACTIONS,
	classifyRoute,
} from "../../security/critical-actions.ts";
import { FRAUD_ROUTE_ROLES } from "./policy.ts";

const MIGRATION = readFileSync(
	fileURLToPath(
		new URL("../../../db/migrations/0098_m16_m53.sql", import.meta.url),
	),
	"utf8",
);

/** The values inside `"<column>" in ('a','b')` of a CHECK constraint named by its column. */
function checkValues(column: string): string[] {
	const re = new RegExp(`"${column}" in \\(([^)]*)\\)`);
	const match = re.exec(MIGRATION);
	if (!match) throw new Error(`no CHECK list for ${column}`);
	return [...(match[1] ?? "").matchAll(/'([^']+)'/g)].map((m) => m[1] ?? "");
}

describe("contract enums match the migration's CHECK constraints", () => {
	test("act types", () => {
		const contract: string[] = [...FRAUD_ACT_TYPES];
		expect(contract.sort()).toEqual(checkValues("act_type").sort());
	});

	test("subject types", () => {
		const contract: string[] = [...FRAUD_SUBJECT_TYPES];
		expect(contract.sort()).toEqual(checkValues("subject_type").sort());
	});

	test("hold statuses", () => {
		const contract: string[] = [...FRAUD_HOLD_STATUSES];
		const holdStatuses = [
			...(
				/"fraud_hold"\."status" in \(([^)]*)\)/.exec(MIGRATION)?.[1] ?? ""
			).matchAll(/'([^']+)'/g),
		].map((m) => m[1] ?? "");
		expect(contract.sort()).toEqual(holdStatuses.sort());
	});

	test("ai statuses", () => {
		const contract: string[] = [...FRAUD_AI_STATUSES];
		expect(contract.sort()).toEqual(checkValues("ai_status").sort());
	});
});

describe("request and response schemas", () => {
	const act = {
		act_type: "vendor.bank_changed",
		subject_type: "vendor",
		subject_id: "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c",
		payee_id: "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7d",
		amount_minor: null,
	};

	test("an evaluation body is accepted with optional facts left out", () => {
		expect(fraudAssessmentBodySchema.safeParse(act).success).toBe(true);
	});

	test("an unknown field is refused (strict): free text cannot reach the AI through the body", () => {
		expect(
			fraudAssessmentBodySchema.safeParse({ ...act, comment: "libre" }).success,
		).toBe(false);
	});

	test("a negative or absurd amount is refused", () => {
		expect(
			fraudAssessmentBodySchema.safeParse({ ...act, amount_minor: -1 }).success,
		).toBe(false);
		expect(
			fraudAssessmentBodySchema.safeParse({ ...act, amount_minor: 1e15 }).success,
		).toBe(false);
	});

	test("a response of an assessment with a hold validates", () => {
		const response = {
			id: "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7e",
			act_type: "vendor.bank_changed",
			subject_type: "vendor",
			subject_id: "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c",
			final_decision: "hold",
			rule_outcome: "hold",
			rules: [{ code: "FR-01", outcome: "hold", summary: "Cambio de cuenta." }],
			ai: {
				status: "ai_unavailable",
				score: null,
				severity: null,
				reasons: [],
			},
			hold: {
				id: "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7f",
				assessment_id: "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7e",
				assessment: {
					act_type: "vendor.bank_changed",
					subject_type: "vendor",
					subject_id: "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c",
					amount_minor: null,
					rule_outcome: "hold",
					rules: [
						{ code: "FR-01", outcome: "hold", summary: "Cambio de cuenta." },
					],
					ai: {
						status: "ai_unavailable",
						score: null,
						severity: null,
						reasons: [],
					},
				},
				status: "open",
				council_approval_id: null,
				decided_at: null,
				decision_reason: null,
				created_at: "2026-12-10T15:00:00.000Z",
			},
			replayed: false,
			created_at: "2026-12-10T15:00:00.000Z",
		};
		expect(fraudAssessmentResponseSchema.safeParse(response).success).toBe(
			true,
		);
		expect(fraudHoldSchema.safeParse(response.hold).success).toBe(true);
	});

	test("the AI reasons are at most five", () => {
		const reasons = Array.from({ length: 6 }, (_, i) => ({
			code: `r${i}`,
			summary: "x",
		}));
		const response = {
			ai: { status: "ok", score: 0.2, severity: "low", reasons },
		};
		expect(
			fraudAssessmentResponseSchema.pick({ ai: true }).safeParse(response)
				.success,
		).toBe(false);
	});

	test("release needs a council approval id; reject needs a reason", () => {
		expect(fraudHoldReleaseBodySchema.safeParse({}).success).toBe(false);
		expect(
			fraudHoldReleaseBodySchema.safeParse({ council_approval_id: "apr-1" })
				.success,
		).toBe(true);
		expect(fraudHoldRejectBodySchema.safeParse({ reason: "   " }).success).toBe(
			false,
		);
		expect(
			fraudHoldRejectBodySchema.safeParse({ reason: "Pago no pedido" }).success,
		).toBe(true);
	});
});

describe("OpenAPI catalog", () => {
	const keys = [
		"POST /v1/fraud/assessments",
		"GET /v1/fraud/holds",
		"GET /v1/fraud/holds/:id",
		"POST /v1/fraud/holds/:id/release",
		"POST /v1/fraud/holds/:id/reject",
	];

	test("every M53 route is documented with its policy roles and schemas", () => {
		for (const key of keys) {
			const meta = ROUTE_CATALOG[key as keyof typeof ROUTE_CATALOG];
			expect(meta, key).toBeDefined();
			expect(meta?.access).toBe("tenant");
			expect(meta?.tag).toBe("fraud");
			expect(meta?.response, key).toBeDefined();
		}
	});

	test("the catalog roles are the policy roles (one source)", () => {
		expect(
			ROUTE_CATALOG["POST /v1/fraud/assessments" as keyof typeof ROUTE_CATALOG]
				?.roles,
		).toEqual(FRAUD_ROUTE_ROLES.evaluate);
		expect(
			ROUTE_CATALOG["GET /v1/fraud/holds" as keyof typeof ROUTE_CATALOG]?.roles,
		).toEqual(FRAUD_ROUTE_ROLES.read_holds);
		expect(
			ROUTE_CATALOG[
				"POST /v1/fraud/holds/:id/release" as keyof typeof ROUTE_CATALOG
			]?.roles,
		).toEqual(FRAUD_ROUTE_ROLES.release);
		expect(
			ROUTE_CATALOG[
				"POST /v1/fraud/holds/:id/reject" as keyof typeof ROUTE_CATALOG
			]?.roles,
		).toEqual(FRAUD_ROUTE_ROLES.reject);
	});

	test("mutable M53 routes document their body and a 201 or 200 response", () => {
		const evaluate =
			ROUTE_CATALOG["POST /v1/fraud/assessments" as keyof typeof ROUTE_CATALOG];
		expect(evaluate?.body).toBe(fraudAssessmentBodySchema);
		expect(evaluate?.successStatus).toBe(201);
		expect(
			ROUTE_CATALOG[
				"POST /v1/fraud/holds/:id/release" as keyof typeof ROUTE_CATALOG
			]?.body,
		).toBe(fraudHoldReleaseBodySchema);
		expect(
			ROUTE_CATALOG[
				"POST /v1/fraud/holds/:id/reject" as keyof typeof ROUTE_CATALOG
			]?.body,
		).toBe(fraudHoldRejectBodySchema);
	});
});

describe("critical-actions registry for the M53 routes", () => {
	test("the evaluation route is critical, never held itself, and carries signals", () => {
		const entry = classifyRoute("POST", "/v1/fraud/assessments");
		expect(entry?.classification).toBe("critical");
		expect(entry?.holdMode).toBe("never");
		expect(entry?.holdRecommended).toBe(false);
		expect(entry?.signals.length).toBeGreaterThan(0);
	});

	test("release and reject are human only, and release is critical with the council as its guard", () => {
		const release = classifyRoute("POST", "/v1/fraud/holds/:id/release");
		const reject = classifyRoute("POST", "/v1/fraud/holds/:id/reject");
		expect(release?.classification).toBe("critical");
		expect(release?.humanOnly).toBe(true);
		expect(release?.risk).toBe("critical");
		expect(release?.signals).toContain("council_approval");
		expect(reject?.humanOnly).toBe(true);
		expect(reject?.classification).toBe("critical");
	});

	test("no M53 mutable route is held as 'before' (an M53 decision is not held by M53 again)", () => {
		const fraud = CRITICAL_ACTIONS.filter((e) =>
			e.path.startsWith("/v1/fraud/"),
		);
		expect(fraud).toHaveLength(3);
		expect(fraud.some((e) => e.holdMode === "before")).toBe(false);
	});
});
