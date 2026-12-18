// RF-115 (#387): the resident PQRS cycle over HTTP. A resident radicates, follows the case in the own
// list, and receives the administration's final answer in the detail. Another resident (copropietario
// own-scope) never sees it. Dev-auth HTTP like pqrs-access.test.ts; DB rows when TEST_DATABASE_URL set.
import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
	DEV_COPROPERTY_A,
	DEV_USER_ALPHA,
	DEV_USER_MU,
	DEV_USER_ZETA,
	resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

function call(method: string, path: string, user: string, body?: unknown): Promise<Response> {
	const headers: Record<string, string> = {
		"x-coproperty-id": DEV_COPROPERTY_A,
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

beforeEach(async () => {
	resetDevTenantStore();
	if (DB_TESTS) await resetOperationsFixtures();
});

describe("PQRS resident cycle (RF-115, #387)", () => {
	test("resident radicates, follows her own list, and receives the admin answer", async () => {
		const createdRes = await call("POST", "/v1/pqrs", DEV_USER_ZETA, {
			subject: "Filtración en el apartamento 302",
			type_code: "PQRS-PET",
		});
		expect(createdRes.status).toBe(201);
		const created = ((await createdRes.json()) as { pqrs: { id: string } }).pqrs;

		// The other own-scope resident does not see the case in his list nor in detail.
		const othersList = await call("GET", "/v1/pqrs", DEV_USER_MU);
		expect(othersList.status).toBe(200);
		const otherIds = ((await othersList.json()) as { items: { id: string }[] }).items.map((p) => p.id);
		expect(otherIds).not.toContain(created.id);
		expect((await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_MU)).status).toBe(403);

		// Before the answer, the resident sees her case open with no answer text.
		const before = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ZETA);
		expect(before.status).toBe(200);
		const beforeBody = (await before.json()) as { pqrs: { status: string; answer_text: string | null } };
		expect(beforeBody.pqrs).toMatchObject({ status: "open", answer_text: null });

		// admin_ph writes the final answer (human only, D-12); it closes the case.
		const answered = await call("POST", `/v1/pqrs/${created.id}/answer`, DEV_USER_ALPHA, {
			answer: "Ya se radicó la visita del técnico para revisar la filtración.",
		});
		expect(answered.status).toBe(200);

		// The resident now receives that answer in her detail and in her own list.
		const after = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ZETA);
		expect(after.status).toBe(200);
		const afterBody = (await after.json()) as { pqrs: { status: string; answer_text: string | null } };
		expect(afterBody.pqrs.status).toBe("closed");
		expect(afterBody.pqrs.answer_text).toContain("visita del técnico");

		const ownList = await call("GET", "/v1/pqrs", DEV_USER_ZETA);
		expect(ownList.status).toBe(200);
		const items = ((await ownList.json()) as { items: { id: string; answer_text: string | null }[] }).items;
		const mine = items.find((p) => p.id === created.id);
		expect(mine?.answer_text).toContain("visita del técnico");
	});

	test("a case radicated by the administration is not in the resident's own list", async () => {
		const createdRes = await call("POST", "/v1/pqrs", DEV_USER_ALPHA, {
			subject: "Solicitud creada por la administración",
			type_code: "PQRS-PET",
		});
		expect(createdRes.status).toBe(201);
		const created = ((await createdRes.json()) as { pqrs: { id: string } }).pqrs;

		const ownList = await call("GET", "/v1/pqrs", DEV_USER_ZETA);
		const ids = ((await ownList.json()) as { items: { id: string }[] }).items.map((p) => p.id);
		expect(ids).not.toContain(created.id);
		expect((await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ZETA)).status).toBe(403);
	});
});
