// M53 HTTP and RBAC, cell by cell: each dev user (one per role family) against each of the four M53 routes. Denied cells run
// without a database (the role check happens before any query). Allowed cells need Postgres and are skipped without it.
// Also: missing credentials, a member of A sending B, a missing Idempotency-Key, and a body that fails validation.
import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { createApp } from "../../app.ts";
import {
	DEV_COPROPERTY_A,
	DEV_COPROPERTY_B,
	DEV_USER_ALPHA,
	DEV_USER_BETA,
	DEV_USER_DELTA,
	DEV_USER_EPSILON,
	DEV_USER_ETA,
	DEV_USER_GAMMA,
	DEV_USER_IOTA,
	DEV_USER_THETA,
	DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { FRAUD_ROUTE_ROLES, type FraudRoute } from "./policy.ts";
import { resetFraudDeps, setFraudDeps } from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

type Cell = {
	route: FraudRoute;
	method: "POST" | "GET";
	path: (id: string) => string;
};

// The four routes with their method and path. The id is a random uuid for the allowed-cell check (it does not exist, so the
// allowed role gets 404 fraud_hold_not_found, which proves the role passed).
const ROUTES: Cell[] = [
	{ route: "evaluate", method: "POST", path: () => "/v1/fraud/assessments" },
	{ route: "read_holds", method: "GET", path: (id) => `/v1/fraud/holds/${id}` },
	{
		route: "release",
		method: "POST",
		path: (id) => `/v1/fraud/holds/${id}/release`,
	},
	{
		route: "reject",
		method: "POST",
		path: (id) => `/v1/fraud/holds/${id}/reject`,
	},
];

const USERS = [
	{ label: "admin_ph", user: DEV_USER_ALPHA },
	{ label: "presidente_consejo+consejero", user: DEV_USER_GAMMA },
	{ label: "porteria", user: DEV_USER_DELTA },
	{ label: "revisor_fiscal", user: DEV_USER_EPSILON },
	{ label: "residente", user: DEV_USER_ZETA },
	{ label: "director", user: DEV_USER_ETA },
	{ label: "staff", user: DEV_USER_THETA },
	{ label: "accountant", user: DEV_USER_IOTA },
];

/** Expected grant per cell, written out here as the spec table (M53 §3.1), not read back from the policy. */
const EXPECTED_ALLOWED: Record<FraudRoute, Record<string, boolean>> = {
	evaluate: {
		admin_ph: true,
		"presidente_consejo+consejero": true,
		porteria: false,
		revisor_fiscal: false,
		residente: false,
		director: true,
		staff: false,
		accountant: true,
	},
	read_holds: {
		admin_ph: true,
		"presidente_consejo+consejero": true,
		porteria: false,
		revisor_fiscal: true,
		residente: false,
		director: true,
		staff: false,
		accountant: true,
	},
	release: {
		admin_ph: false,
		"presidente_consejo+consejero": true,
		porteria: false,
		revisor_fiscal: false,
		residente: false,
		director: false,
		staff: false,
		accountant: false,
	},
	reject: {
		admin_ph: false,
		"presidente_consejo+consejero": true,
		porteria: false,
		revisor_fiscal: false,
		residente: false,
		director: true,
		staff: false,
		accountant: false,
	},
};

function call(
	cell: Cell,
	id: string,
	headers: Record<string, string>,
	body?: unknown,
): Promise<Response> {
	const h = new Headers(headers);
	if (body !== undefined) h.set("content-type", "application/json");
	const init: RequestInit = { method: cell.method, headers: h };
	if (body !== undefined) init.body = JSON.stringify(body);
	return Promise.resolve(
		app.handle(new Request(`http://localhost${cell.path(id)}`, init)),
	);
}

const idemKey = () => `idem-${randomUUID()}`;
const validBody = () => ({
	act_type: "payment.outgoing",
	subject_type: "payment_intent",
	subject_id: randomUUID(),
	amount_minor: 1000,
	payee_account_registered: true,
	device_known: true,
	ip_known: true,
});

/** Only the body each route needs, so a denied cell cannot fail on validation before the role check. */
function bodyFor(route: FraudRoute): unknown {
	if (route === "evaluate") return validBody();
	if (route === "release") return { council_approval_id: "apr-cell" };
	if (route === "reject") return { reason: "cell" };
	return undefined;
}

describe("M53 route RBAC, cell by cell (denied cells need no database)", () => {
	for (const cell of ROUTES) {
		for (const who of USERS) {
			const allowed = EXPECTED_ALLOWED[cell.route][who.label];
			if (allowed === undefined)
				throw new Error(`no expectation for ${cell.route} / ${who.label}`);
			if (!allowed) {
				test(`${cell.method} ${cell.route} as ${who.label}: 403 forbidden_role`, async () => {
					const res = await call(
						cell,
						randomUUID(),
						{
							"x-dev-user-id": who.user,
							"x-coproperty-id": DEV_COPROPERTY_A,
							"idempotency-key": idemKey(),
						},
						bodyFor(cell.route),
					);
					expect(res.status).toBe(403);
					expect(((await res.json()) as { error: string }).error).toBe(
						"forbidden_role",
					);
				});
			} else {
				test.skipIf(!DB_TESTS)(
					`${cell.method} ${cell.route} as ${who.label}: passes the role check (not 403)`,
					async () => {
						const res = await call(
							cell,
							randomUUID(),
							{
								"x-dev-user-id": who.user,
								"x-coproperty-id": DEV_COPROPERTY_A,
								"idempotency-key": idemKey(),
							},
							bodyFor(cell.route),
						);
						expect(res.status).not.toBe(403);
					},
				);
			}
		}
	}
});

describe("M53 routes: credentials, tenant and input checks (no database)", () => {
	test("no dev user header: 401 unauthenticated", async () => {
		const res = await call(
			ROUTES[0] as Cell,
			"",
			{ "x-coproperty-id": DEV_COPROPERTY_A, "idempotency-key": idemKey() },
			validBody(),
		);
		expect(res.status).toBe(401);
	});

	test("a member of coproperty A sending coproperty B: 403 forbidden_coproperty", async () => {
		const res = await call(
			ROUTES[0] as Cell,
			"",
			{
				"x-dev-user-id": DEV_USER_ALPHA,
				"x-coproperty-id": DEV_COPROPERTY_B,
				"idempotency-key": idemKey(),
			},
			validBody(),
		);
		expect(res.status).toBe(403);
		expect(((await res.json()) as { error: string }).error).toBe(
			"forbidden_coproperty",
		);
	});

	test("evaluate without an Idempotency-Key: 400 idempotency_key_required", async () => {
		const res = await call(
			ROUTES[0] as Cell,
			"",
			{ "x-dev-user-id": DEV_USER_ALPHA, "x-coproperty-id": DEV_COPROPERTY_A },
			validBody(),
		);
		expect(res.status).toBe(400);
		expect(((await res.json()) as { error: string }).error).toBe(
			"idempotency_key_required",
		);
	});

	test("evaluate with an act type outside the list: 400 validation_failed", async () => {
		const res = await call(
			ROUTES[0] as Cell,
			"",
			{
				"x-dev-user-id": DEV_USER_ALPHA,
				"x-coproperty-id": DEV_COPROPERTY_A,
				"idempotency-key": idemKey(),
			},
			{ ...validBody(), act_type: "member.teleport" },
		);
		expect(res.status).toBe(400);
		expect(((await res.json()) as { error: string }).error).toBe(
			"validation_failed",
		);
	});

	test("evaluate with a free-text field the contract does not know: 400 (strict body, no free text to the AI)", async () => {
		const res = await call(
			ROUTES[0] as Cell,
			"",
			{
				"x-dev-user-id": DEV_USER_ALPHA,
				"x-coproperty-id": DEV_COPROPERTY_A,
				"idempotency-key": idemKey(),
			},
			{ ...validBody(), note: "transfer to my cousin" },
		);
		expect(res.status).toBe(400);
	});

	test("release with a non-uuid id: 404 fraud_hold_not_found before any query", async () => {
		const res = await call(
			{
				route: "release",
				method: "POST",
				path: () => "/v1/fraud/holds/not-a-uuid/release",
			},
			"",
			{ "x-dev-user-id": DEV_USER_GAMMA, "x-coproperty-id": DEV_COPROPERTY_A },
			{ council_approval_id: "apr-1" },
		);
		expect(res.status).toBe(404);
		expect(((await res.json()) as { error: string }).error).toBe(
			"fraud_hold_not_found",
		);
	});

	test("the routes are registered on the app", () => {
		const registered = new Set(app.routes.map((r) => `${r.method} ${r.path}`));
		for (const key of [
			"POST /v1/fraud/assessments",
			"GET /v1/fraud/holds",
			"GET /v1/fraud/holds/:id",
			"POST /v1/fraud/holds/:id/release",
			"POST /v1/fraud/holds/:id/reject",
		]) {
			expect(registered.has(key)).toBe(true);
		}
	});
});

describe.skipIf(!DB_TESTS)("M53 routes over HTTP (Postgres)", () => {
	test("a provider that throws synchronously: the request is answered with a recorded hold, never an allow", async () => {
		setFraudDeps({
			ai: {
				runDecisionSupport() {
					throw new Error("sync throw from the provider");
				},
			},
		});
		try {
			const res = await call(
				ROUTES[0] as Cell,
				"",
				{
					"x-dev-user-id": DEV_USER_ALPHA,
					"x-coproperty-id": DEV_COPROPERTY_A,
					"idempotency-key": idemKey(),
				},
				validBody(),
			);
			// The route answers 201 for every recorded assessment (the act was evaluated and stored). The body carries the
			// decision, and for an unreviewed act that decision is a hold with an open hold record, never an allow.
			expect(res.status).toBe(201);
			const body = (await res.json()) as {
				final_decision: string;
				ai: { status: string };
				hold: { status: string } | null;
			};
			expect(body.final_decision).toBe("hold");
			expect(body.ai.status).toBe("ai_unavailable");
			expect(body.hold?.status).toBe("open");
		} finally {
			resetFraudDeps();
		}
	});

	test("an admin evaluates a clean act: 201 allow, the AI unavailable is held instead (no provider wired)", async () => {
		const key = idemKey();
		const act = validBody();
		const res = await call(
			ROUTES[0] as Cell,
			"",
			{
				"x-dev-user-id": DEV_USER_ALPHA,
				"x-coproperty-id": DEV_COPROPERTY_A,
				"idempotency-key": key,
			},
			act,
		);
		expect(res.status).toBe(201);
		const body = (await res.json()) as {
			final_decision: string;
			ai: { status: string };
			hold: { status: string; id: string } | null;
			replayed: boolean;
		};
		expect(body.ai.status).toBe("ai_unavailable");
		expect(body.final_decision).toBe("hold");
		expect(body.hold?.status).toBe("open");
		expect(body.replayed).toBe(false);

		const again = await call(
			ROUTES[0] as Cell,
			"",
			{
				"x-dev-user-id": DEV_USER_ALPHA,
				"x-coproperty-id": DEV_COPROPERTY_A,
				"idempotency-key": key,
			},
			act,
		);
		expect(again.status).toBe(201);
		expect(((await again.json()) as { replayed: boolean }).replayed).toBe(true);

		// The same key with another body is a conflict, not a second act.
		const other = await call(
			ROUTES[0] as Cell,
			"",
			{
				"x-dev-user-id": DEV_USER_ALPHA,
				"x-coproperty-id": DEV_COPROPERTY_A,
				"idempotency-key": key,
			},
			validBody(),
		);
		expect(other.status).toBe(409);
		expect(((await other.json()) as { error: string }).error).toBe(
			"idempotency_conflict",
		);
	});

	test("the director reads the holds list of coproperty A and gets a list shape", async () => {
		const res = await call(
			{
				route: "read_holds",
				method: "GET",
				path: () => "/v1/fraud/holds?status=open",
			},
			"",
			{ "x-dev-user-id": DEV_USER_ETA, "x-coproperty-id": DEV_COPROPERTY_A },
		);
		expect(res.status).toBe(200);
		expect(
			Array.isArray(((await res.json()) as { items: unknown[] }).items),
		).toBe(true);
	});

	test("a hold of coproperty A is 404 for the admin of coproperty B", async () => {
		const created = await call(
			ROUTES[0] as Cell,
			"",
			{
				"x-dev-user-id": DEV_USER_ALPHA,
				"x-coproperty-id": DEV_COPROPERTY_A,
				"idempotency-key": idemKey(),
			},
			validBody(),
		);
		const holdId =
			((await created.json()) as { hold: { id: string } | null }).hold?.id ??
			randomUUID();
		const res = await call(
			{
				route: "read_holds",
				method: "GET",
				path: (id) => `/v1/fraud/holds/${id}`,
			},
			holdId,
			{ "x-dev-user-id": DEV_USER_BETA, "x-coproperty-id": DEV_COPROPERTY_B },
		);
		expect(res.status).toBe(404);
	});
});

// Keeps the expectation table aligned with the policy: every route and role family is covered above.
describe("M53 expectation table matches the policy for the dev users", () => {
	test("each cell's expectation equals the policy for that dev user's roles", () => {
		const roleSets: Record<string, string[]> = {
			admin_ph: ["admin_ph"],
			"presidente_consejo+consejero": ["presidente_consejo", "consejero"],
			porteria: ["porteria"],
			revisor_fiscal: ["revisor_fiscal"],
			residente: ["residente"],
			director: ["director"],
			staff: ["staff"],
			accountant: ["accountant"],
		};
		for (const route of Object.keys(EXPECTED_ALLOWED) as FraudRoute[]) {
			for (const [label, roles] of Object.entries(roleSets)) {
				const allowed = (FRAUD_ROUTE_ROLES[route] as readonly string[]).some(
					(r) => roles.includes(r),
				);
				expect(allowed).toBe(EXPECTED_ALLOWED[route][label] === true);
			}
		}
	});
});
