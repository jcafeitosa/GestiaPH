// Walk-in unit and destination, the check-out route (walk-in and pre-authorized), and the open-visits list on Postgres
// with FORCE RLS: cross-tenant, idempotency, append-only guards, purged rows, roles. Needs TEST_DATABASE_URL.

import { describe, expect, test, beforeAll } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { units, visitEvents, visitorLog, visits } from "../../db/schema.ts";
import {
	DEV_COPROPERTY_A,
	DEV_COPROPERTY_B,
	DEV_MANAGEMENT_COMPANY_ID,
	DEV_USER_BETA,
	DEV_USER_DELTA,
	DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { coproperties, managementCompanies } from "../../db/schema.ts";
import {
	checkOutWalkIn,
	createPreAuthorization,
	listOpenVisits,
	purgeExpiredVisitorDocuments,
	registerWalkIn,
} from "./porteria-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const DAY = 86_400_000;
const DOC = "1020304050";
const app = createApp();

beforeAll(async () => {
		await ownerTx(DEV_COPROPERTY_A, async (tx) => {
		await tx.execute(sql`select set_config('app.management_company_id', ${DEV_MANAGEMENT_COMPANY_ID}, true)`);
			await tx
				.insert(managementCompanies)
				.values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administração de desenvolvimento" })
				.onConflictDoNothing();
			await tx
				.insert(coproperties)
				.values({
					id: DEV_COPROPERTY_A,
					managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
					displayName: "Conjunto de desenvolvimento A",
					countryCode: "CO",
				})
				.onConflictDoNothing();
		});
		});
		await ownerTx(DEV_COPROPERTY_B, async (tx) => {
		await tx.execute(sql`select set_config('app.management_company_id', ${DEV_MANAGEMENT_COMPANY_ID}, true)`);
		await tx
			.insert(managementCompanies)
			.values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administração de desenvolvimento" })
			.onConflictDoNothing();
		await tx
			.insert(coproperties)
			.values({
				id: DEV_COPROPERTY_B,
				managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
				displayName: "Conjunto de desenvolvimento B",
				countryCode: "CO",
			})
			.onConflictDoNothing();
});

const ctxA: TenantContext = {
	userId: DEV_USER_DELTA,
	managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
	copropertyId: DEV_COPROPERTY_A,
	roles: [Role.PORTERIA],
};
const ctxB: TenantContext = { ...ctxA, copropertyId: DEV_COPROPERTY_B };

function request(
	method: string,
	path: string,
	user: string,
	copropertyId: string,
	body?: unknown,
): Request {
	return new Request(`http://localhost${path}`, {
		method,
		headers: {
			"x-coproperty-id": copropertyId,
			"x-dev-user-id": user,
			"content-type": "application/json",
		},
		body: body === undefined ? undefined : JSON.stringify(body),
	});
}

async function newUnit(copropertyId: string): Promise<string> {
	const [row] = await ownerTx(copropertyId, (tx) =>
		tx
			.insert(units)
			.values({
				copropertyId,
				countryCode: "CO",
				unitCode: `C-${randomUUID().slice(0, 8)}`,
				unitType: "apartamento",
				kindCode: "apartamento",
			})
			.returning({ id: units.id }),
	);
	if (!row) throw new Error("unit not created");
	return row.id;
}

async function expectError(
	run: Promise<unknown>,
	pattern: RegExp,
): Promise<void> {
	const err = await run.then(
		() => null,
		(e: unknown) => e,
	);
	expect(err).not.toBeNull();
	expect(`${String(err)} ${String((err as Error).cause ?? "")}`).toMatch(
		pattern,
	);
}

async function walkInViaRoute(
	unitId: string | undefined,
	destination?: string,
): Promise<string> {
	const body: Record<string, unknown> = {
		kind: "walk_in",
		document_type: "CC",
		document_number: DOC,
		visitor_name: "Visitante Prueba",
	};
	if (unitId !== undefined) body.unit_id = unitId;
	if (destination !== undefined) body.destination = destination;
	const res = await app.handle(
		request(
			"POST",
			"/v1/porteria/visits",
			DEV_USER_DELTA,
			DEV_COPROPERTY_A,
			body,
		),
	);
	expect(res.status).toBe(201);
	return ((await res.json()) as { visit: { id: string } }).visit.id;
}

async function logRow(copropertyId: string, id: string) {
	const [row] = await ownerTx(copropertyId, (tx) =>
		tx.select().from(visitorLog).where(eq(visitorLog.id, id)),
	);
	return row;
}

describe.skipIf(!DB_TESTS)(
	"walk-in unit_id and destination (migration 0124, own fields)",
	() => {
		test("unit_id and destination are stored on the walk-in row", async () => {
			const unitId = await newUnit(DEV_COPROPERTY_A);
			const id = await walkInViaRoute(unitId, "  Entrega paquete  ");
			const row = await logRow(DEV_COPROPERTY_A, id);
			expect(row).toMatchObject({ unitId, destination: "Entrega paquete" });
		});

		test("a unit of another coproperty is refused with 404 and nothing is stored", async () => {
			const foreignUnit = await newUnit(DEV_COPROPERTY_B);
			const res = await app.handle(
				request(
					"POST",
					"/v1/porteria/visits",
					DEV_USER_DELTA,
					DEV_COPROPERTY_A,
					{
						kind: "walk_in",
						document_type: "CC",
						document_number: DOC,
						visitor_name: "Visitante Prueba",
						unit_id: foreignUnit,
					},
				),
			);
			expect(res.status).toBe(404);
			expect(await res.json()).toEqual({
				error: "not_found",
				message: "Unidad no encontrada.",
			});
		});

		test("a destination above 80 characters, a non-uuid unit_id and the old reason key are refused with 400", async () => {
			const unitId = await newUnit(DEV_COPROPERTY_A);
			for (const extra of [
				{ destination: "x".repeat(81) },
				{ unit_id: "101" },
				{ reason: "Unidad 101" },
			]) {
				const res = await app.handle(
					request(
						"POST",
						"/v1/porteria/visits",
						DEV_USER_DELTA,
						DEV_COPROPERTY_A,
						{
							kind: "walk_in",
							document_type: "CC",
							document_number: DOC,
							visitor_name: "Visitante Prueba",
							unit_id: unitId,
							...extra,
						},
					),
				);
				const text = await res.text();
				expect(res.status).toBe(400);
				expect(text).toContain("invalid_field");
				expect(text).not.toContain("x".repeat(81));
				expect(text).not.toContain("Unidad 101");
			}
		});
	},
);

describe.skipIf(!DB_TESTS)("POST /v1/porteria/visits/:id/check-out", () => {
	test("walk-in: 200 with the check-out instant; a repeat answers the original instant", async () => {
		const id = await walkInViaRoute(undefined);
		const first = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${id}/check-out`,
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		expect(first.status).toBe(200);
		const firstBody = (await first.json()) as {
			visit: Record<string, unknown>;
		};
		expect(firstBody.visit).toMatchObject({
			id,
			kind: "walk_in",
			status: "checked_out",
		});
		const stamp = String(firstBody.visit.checked_out_at);

		const again = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${id}/check-out`,
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		expect(again.status).toBe(200);
		expect(
			((await again.json()) as { visit: { checked_out_at: string } }).visit
				.checked_out_at,
		).toBe(stamp);

		const row = await logRow(DEV_COPROPERTY_A, id);
		expect(row?.checkedOutAt?.toISOString()).toBe(stamp);
	});

	test("the check-out answer carries no name and no document", async () => {
		const id = await walkInViaRoute(undefined);
		const res = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${id}/check-out`,
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		const text = await res.text();
		expect(text).not.toContain("Visitante Prueba");
		expect(text).not.toContain(DOC);
	});

	test("pre-authorized: a planned visit cannot check out (409); a checked-in visit does, once, with one bitácora event", async () => {
		const unitId = await newUnit(DEV_COPROPERTY_A);
		const created = await createPreAuthorization(ctxA, {
			unitId,
			visitorName: "Preautorizado",
			validFrom: new Date(Date.now() - DAY),
			validTo: new Date(Date.now() + DAY),
			clientEventId: null,
			hostUserId: DEV_USER_DELTA,
		});
		if (!created.ok) throw new Error("visit not created");
		const visitId = created.visit.id;

		const planned = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${visitId}/check-out`,
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		expect(planned.status).toBe(409);
		expect(((await planned.json()) as { error: string }).error).toBe(
			"invalid_transition",
		);

		// No check-in route exists yet: the gate step is simulated directly in the owner context.
		await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx
				.update(visits)
				.set({ status: "checked_in", checkedInAt: new Date() })
				.where(eq(visits.id, visitId)),
		);
		const first = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${visitId}/check-out`,
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		expect(first.status).toBe(200);
		const stamp = (
			(await first.json()) as { visit: { checked_out_at: string } }
		).visit.checked_out_at;
		const again = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${visitId}/check-out`,
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		expect(again.status).toBe(200);
		expect(
			((await again.json()) as { visit: { checked_out_at: string } }).visit
				.checked_out_at,
		).toBe(stamp);

		const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx.select().from(visitEvents).where(eq(visitEvents.visitId, visitId)),
		);
		expect(events.map((e) => e.type).sort()).toEqual([
			"checked_out",
			"created",
		]);
	});

	test("a resident (not gate staff) is refused with 403 and the row is untouched", async () => {
		const id = await walkInViaRoute(undefined);
		const res = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${id}/check-out`,
				DEV_USER_ZETA,
				DEV_COPROPERTY_A,
			),
		);
		expect(res.status).toBe(403);
		expect((await logRow(DEV_COPROPERTY_A, id))?.checkedOutAt).toBeNull();
	});

	test("an unknown id is 404, and a foreign id is 404 for coproperty B (cross-tenant)", async () => {
		const id = await walkInViaRoute(undefined);
		const unknown = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/vis-nope/check-out`,
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		expect(unknown.status).toBe(404);

		// DEV_USER_BETA is admin of coproperty B: the request passes the role check and must still not reach A's row.
		const foreign = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${id}/check-out`,
				DEV_USER_BETA,
				DEV_COPROPERTY_B,
			),
		);
		expect(foreign.status).toBe(404);
		expect((await logRow(DEV_COPROPERTY_A, id))?.checkedOutAt).toBeNull();
	});

	test("a purged walk-in is refused with 409 record_purged and stays anonymised", async () => {
		const { row } = await registerWalkIn(ctxA, {
			visitorName: "Ya purgado",
			documentType: "CC",
			documentNumber: DOC,
			clientEventId: null,
			destination: "Apto 1",
			now: new Date(Date.now() - 40 * DAY),
		});
		await purgeExpiredVisitorDocuments(ctxA, 30);
		const res = await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${row.id}/check-out`,
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		expect(res.status).toBe(409);
		expect(((await res.json()) as { error: string }).error).toBe(
			"record_purged",
		);
		const after = await logRow(DEV_COPROPERTY_A, row.id);
		expect(after).toMatchObject({
			visitorName: null,
			destination: null,
			purgedAt: expect.any(Date),
		});
	});
});

describe.skipIf(!DB_TESTS)(
	"walk-in check-out at the database: append-only and tenant-scoped",
	() => {
		test("the app role cannot change unit_id or destination of a walk-in (only checked_out_at is granted)", async () => {
			const { row } = await registerWalkIn(ctxA, {
				visitorName: "Columna protegida",
				documentType: "CC",
				documentNumber: DOC,
				clientEventId: null,
				destination: "Original",
			});
			await expectError(
				withTenantContext(ctxA, (tx) =>
					tx.execute(
						sql`update visitor_log set destination = 'Cambiado' where id = ${row.id}`,
					),
				),
				/permission denied/i,
			);
		});

		test("a second change of checked_out_at is refused by the guard, even for the table owner", async () => {
			const { row } = await registerWalkIn(ctxA, {
				visitorName: "Salida una vez",
				documentType: "CC",
				documentNumber: DOC,
				clientEventId: null,
			});
			await withTenantContext(ctxA, (tx) =>
				tx.execute(
					sql`update visitor_log set checked_out_at = now() where id = ${row.id}`,
				),
			);
			await expectError(
				ownerTx(DEV_COPROPERTY_A, (tx) =>
					tx.execute(
						sql`update visitor_log set checked_out_at = now() + interval '1 minute' where id = ${row.id}`,
					),
				),
				/append-only/i,
			);
		});

		test("coproperty B cannot check out A's walk-in through the store", async () => {
			const { row } = await registerWalkIn(ctxA, {
				visitorName: "Aislado",
				documentType: "CC",
				documentNumber: DOC,
				clientEventId: null,
			});
			expect(await checkOutWalkIn(ctxB, row.id)).toEqual({
				ok: false,
				code: "not_found",
			});
			expect((await logRow(DEV_COPROPERTY_A, row.id))?.checkedOutAt).toBeNull();
		});
	},
);

describe.skipIf(!DB_TESTS)("GET /v1/porteria/visits/open", () => {
	test("lists open walk-ins with unit and destination, and drops them after check-out", async () => {
		const unitId = await newUnit(DEV_COPROPERTY_A);
		const id = await walkInViaRoute(unitId, "Mudanza");
		const open = await app.handle(
			request(
				"GET",
				"/v1/porteria/visits/open",
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		expect(open.status).toBe(200);
		const items = (
			(await open.json()) as {
				items: { id: string; unit_id: string; destination: string }[];
			}
		).items;
		expect(items.find((i) => i.id === id)).toMatchObject({
			unit_id: unitId,
			destination: "Mudanza",
		});

		await app.handle(
			request(
				"POST",
				`/v1/porteria/visits/${id}/check-out`,
				DEV_USER_DELTA,
				DEV_COPROPERTY_A,
			),
		);
		const after = await listOpenVisits(ctxA);
		expect(after.map((v) => v.id)).not.toContain(id);
		const other = await listOpenVisits(ctxB);
		expect(other.map((v) => v.id)).not.toContain(id);
	});
});
