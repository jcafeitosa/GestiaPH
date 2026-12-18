// M13 fiscal queue routes: the emisorId guard answers 400 invalid_emisor_id for an authenticated caller and 401 for an
// anonymous one, before the emisorId is parsed. No TEST_DATABASE_URL needed: dev auth (test preload) resolves the
// membership from the in-memory dev store, and the refusal happens before the queue is read or written.
import { describe, expect, spyOn, test } from "bun:test";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { DEV_COPROPERTY_A, DEV_USER_IOTA } from "../../tenant/dev-store.ts";

const app = createApp();
const ITEM_ID = "7f3c1d2e-5a6b-4c8d-9e0f-1a2b3c4d5e6f";
const AUTHENTICATED = {
	"x-dev-user-id": DEV_USER_IOTA,
	"x-coproperty-id": DEV_COPROPERTY_A,
};

// Legacy key with the check digit, the NIT without its prefix, and a NIT shorter than 6 digits.
const INVALID_EMISOR_IDS = ["900123456-7-FE", "900123456", "12345-FE"] as const;

const ROUTES: ReadonlyArray<{
	name: string;
	method: string;
	path: (emisorId: string) => string;
}> = [
	{
		name: "GET fila",
		method: "GET",
		path: (e) => `/v1/fiscal/emisores/${e}/fila`,
	},
	{
		name: "POST fila",
		method: "POST",
		path: (e) => `/v1/fiscal/emisores/${e}/fila`,
	},
	{
		name: "POST fila/:itemId/registro",
		method: "POST",
		path: (e) => `/v1/fiscal/emisores/${e}/fila/${ITEM_ID}/registro`,
	},
	{
		name: "POST fila/:itemId/faturar",
		method: "POST",
		path: (e) => `/v1/fiscal/emisores/${e}/fila/${ITEM_ID}/faturar`,
	},
	{
		name: "POST fila/:itemId/event",
		method: "POST",
		path: (e) => `/v1/fiscal/emisores/${e}/fila/${ITEM_ID}/event`,
	},
];

function call(
	method: string,
	path: string,
	headers: Record<string, string>,
): Promise<Response> {
	return app.handle(
		new Request(`http://localhost${path}`, { method, headers }),
	);
}

describe("M13 fiscal queue routes: emisorId guard without a database", () => {
	for (const route of ROUTES) {
		for (const emisorId of INVALID_EMISOR_IDS) {
			test(`${route.name} with "${emisorId}" (authenticated) answers 400 invalid_emisor_id`, async () => {
				const res = await call(
					route.method,
					route.path(emisorId),
					AUTHENTICATED,
				);
				expect(res.status).toBe(400);
				expect(await res.json()).toMatchObject({ error: "invalid_emisor_id" });
			});
		}

		// The emisorId is invalid on purpose: a parser that ran before the caller check would answer 400
		// invalid_emisor_id, so a 401 here shows the caller check comes first. It does not prove that no database
		// call happened; this suite has no database.
		test(`${route.name} anonymous with an invalid emisorId answers 401 unauthenticated (caller checked before the id is parsed)`, async () => {
			const res = await call(
				route.method,
				route.path(INVALID_EMISOR_IDS[0]),
				{},
			);
			expect(res.status).toBe(401);
			expect(await res.json()).toMatchObject({ error: "unauthenticated" });
		});
	}
});

// Ordering regression: with an authenticated caller and an invalid emisorId, the preflight must refuse before the
// tenant transaction opens. The spy throws if db.transaction is called, so the test fails with or without a database
// when the preflight is removed from the route.
describe("M13 fiscal queue routes: refusal happens before the tenant transaction opens", () => {
	for (const route of ROUTES) {
		test(`${route.name} with an invalid emisorId does not open a database transaction`, async () => {
			const spy = spyOn(db, "transaction").mockImplementation(() => {
				throw new Error(
					"tenant transaction opened before the emisorId refusal",
				);
			});
			try {
				const res = await call(
					route.method,
					route.path(INVALID_EMISOR_IDS[0]),
					AUTHENTICATED,
				);
				expect(res.status).toBe(400);
				expect(await res.json()).toMatchObject({ error: "invalid_emisor_id" });
				expect(spy).not.toHaveBeenCalled();
			} finally {
				spy.mockRestore();
			}
		});
	}
});
