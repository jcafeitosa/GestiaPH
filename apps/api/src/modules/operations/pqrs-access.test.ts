// M5 PQRS role gates, deadline secrecy and cross-tenant access over HTTP against Postgres.
// Runs only when TEST_DATABASE_URL is set. Spec: docs/specs/modulos/M5-pqrs.md sections 3, 4 (RN-5, RN-7)
// and 11 (C-1, C-2). Uses only existing grants: no schema change is needed for these assertions.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
	DEV_COPROPERTY_A,
	DEV_COPROPERTY_B,
	DEV_USER_ALPHA,
	DEV_USER_BETA,
	DEV_USER_ETA,
	DEV_USER_GAMMA,
	DEV_USER_IOTA,
	DEV_USER_THETA,
	DEV_USER_ZETA,
	resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

function call(
	method: string,
	path: string,
	user: string,
	body?: unknown,
	coproperty: string = DEV_COPROPERTY_A,
): Promise<Response> {
	const headers: Record<string, string> = {
		"x-coproperty-id": coproperty,
		"x-dev-user-id": user,
	};
	if (body !== undefined) headers["content-type"] = "application/json";
	return Promise.resolve(
		app.handle(
			new Request(`http://localhost${path}`, {
				method,
				headers,
				body: body === undefined ? undefined : JSON.stringify(body),
			}),
		),
	);
}

type PqrsBody = {
	id: string;
	radicado_number: number;
	routed_to: string;
	status: string;
};

async function radicar(
	subject: string,
	typeCode = "PQRS-PET",
	user = DEV_USER_ZETA,
	coproperty = DEV_COPROPERTY_A,
) {
	const res = await call(
		"POST",
		"/v1/pqrs",
		user,
		{ subject, type_code: typeCode },
		coproperty,
	);
	expect(res.status).toBe(201);
	return ((await res.json()) as { pqrs: PqrsBody & Record<string, unknown> })
		.pqrs;
}

beforeEach(async () => {
	resetDevTenantStore();
	if (DB_TESTS) await resetOperationsFixtures();
});

describe("M5 role gates (section 3)", () => {
	test("the council (read-only) cannot change a case's status: 403 forbidden_role, status unchanged", async () => {
		const created = await radicar("Caso que el consejo no puede mover");
		const res = await call(
			"PATCH",
			`/v1/pqrs/${created.id}/status`,
			DEV_USER_GAMMA,
			{ to_status: "closed" },
		);
		expect(res.status).toBe(403);
		expect(await res.json()).toMatchObject({ error: "forbidden_role" });
		const read = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ALPHA);
		expect(await read.json()).toMatchObject({ pqrs: { status: "open" } });
	});

	test("staff may move a case but may not radicar one", async () => {
		const created = await radicar("Caso que el staff atiende");
		const move = await call(
			"PATCH",
			`/v1/pqrs/${created.id}/status`,
			DEV_USER_THETA,
			{ to_status: "in_progress" },
		);
		expect(move.status).toBe(200);

		const create = await call("POST", "/v1/pqrs", DEV_USER_THETA, {
			subject: "Radicado creado por staff",
		});
		expect(create.status).toBe(403);
		expect(await create.json()).toMatchObject({ error: "forbidden_role" });
	});

	test("the council may not radicar a case", async () => {
		const res = await call("POST", "/v1/pqrs", DEV_USER_GAMMA, {
			subject: "Radicado creado por el consejo",
		});
		expect(res.status).toBe(403);
	});

	test("a resident may not change a status", async () => {
		const created = await radicar("Caso que el residente no mueve");
		const res = await call(
			"PATCH",
			`/v1/pqrs/${created.id}/status`,
			DEV_USER_ZETA,
			{ to_status: "closed" },
		);
		expect(res.status).toBe(403);
	});

	test("director and accountant have no access to PQRS reads", async () => {
		for (const user of [DEV_USER_ETA, DEV_USER_IOTA]) {
			expect((await call("GET", "/v1/pqrs", user)).status).toBe(403);
		}
	});
});

describe(
	"M5 deadline secrecy (C-2) and routing (D-1)",
	() => {
		test("the created case exposes no response deadline before D-5 is approved", async () => {
			const created = await radicar("Solicitud sin plazo visible", "PQRS-PET");
			const res = await call("POST", "/v1/pqrs", DEV_USER_ALPHA, {
				subject: "Otra solicitud sin plazo",
			});
			const body = (await res.json()) as { pqrs: Record<string, unknown> };
			for (const key of [
				"due_date",
				"dueDate",
				"due_at",
				"dueAt",
				"received_at",
				"receivedAt",
				"response_days_business",
				"responseDaysBusiness",
			]) {
				expect(body.pqrs).not.toHaveProperty(key);
			}
			expect(Object.keys(created).sort()).toEqual(
				[
					"answer_text",
					"answered_at",
					"assignee_user_id",
					"copropertyId",
					"created_at",
					"escalated_at",
					"escalation_target",
					"id",
					"radicado_number",
					"routed_to",
					"status",
					"subject",
					"type_code",
					"unit_id",
				].sort(),
			);
		});

		test("a PQRS-DEN keeps its radicado in M5 and is listed there, routed to M25 (D-1)", async () => {
			const den = await radicar(
				"Ruido constante del vecino del 302",
				"PQRS-DEN",
			);
			expect(den).toMatchObject({ routed_to: "M25", status: "open" });
			expect(typeof den.radicado_number).toBe("number");
			const list = await call("GET", "/v1/pqrs", DEV_USER_GAMMA);
			const items = ((await list.json()) as { items: PqrsBody[] }).items;
			expect(items.find((p) => p.id === den.id)).toMatchObject({
				routed_to: "M25",
				radicado_number: den.radicado_number,
			});
		});
	},
);

describe(
	"M5 cross-tenant access for administration and staff (G-TENANT)",
	() => {
		test("staff of coproperty A cannot read or change a case of coproperty B", async () => {
			const inB = await radicar(
				"Caso privado de la copropiedad B",
				"PQRS-PET",
				DEV_USER_BETA,
				DEV_COPROPERTY_B,
			);

			const read = await call(
				"GET",
				`/v1/pqrs/${inB.id}`,
				DEV_USER_THETA,
				undefined,
				DEV_COPROPERTY_B,
			);
			expect(read.status).not.toBe(200);

			const change = await call(
				"PATCH",
				`/v1/pqrs/${inB.id}/status`,
				DEV_USER_THETA,
				{ to_status: "closed" },
				DEV_COPROPERTY_B,
			);
			expect(change.status).not.toBe(200);

			const still = await call(
				"GET",
				`/v1/pqrs/${inB.id}`,
				DEV_USER_BETA,
				undefined,
				DEV_COPROPERTY_B,
			);
			expect(await still.json()).toMatchObject({ pqrs: { status: "open" } });
		});

		test("the list of coproperty B does not include a case radicated in A by staff", async () => {
			const inA = await radicar("Caso del staff en A");
			const list = await call(
				"GET",
				"/v1/pqrs",
				DEV_USER_BETA,
				undefined,
				DEV_COPROPERTY_B,
			);
			const items = ((await list.json()) as { items: PqrsBody[] }).items;
			expect(items.map((p) => p.id)).not.toContain(inA.id);
		});
	},
);
