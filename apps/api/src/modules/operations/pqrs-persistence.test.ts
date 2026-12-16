// M5 PQRS persistence (migration 0085): history rows, column grants, append-only proof, cross-tenant access, role
// gates for assign / answer / escalate, pqrs.case.escalated.v1 in event_store, business-day deadlines and the M1
// user -> unit link. Runs against Postgres with FORCE RLS; no skip. Needs TEST_DATABASE_URL (set by the API test job).
// Spec: docs/specs/modulos/M5-pqrs.md sections 3, 5, 7, 10 (T-6, T-7, T-4, T-5) and 11 (D-1, D-4, D-5, D-12, C-2).
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { user } from "../../db/auth-schema.ts";
import { db } from "../../db/client.ts";
import {
  eventStore,
  memberships,
  persons,
  pqrs,
  pqrsEvent,
  unitMemberships,
  units,
} from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext, type TenantScope } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { appendEvents, StreamVersionConflictError } from "../../events/event-store.ts";
import { unitsOfUser } from "../directorio/service.ts";
import { changePqrsStatus, createPqrs } from "./store.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";

const app = createApp();

const scopeA: TenantScope = {
	userId: DEV_USER_ALPHA,
	copropertyId: DEV_COPROPERTY_A,
	managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
};
const scopeB: TenantScope = {
	userId: DEV_USER_BETA,
	copropertyId: DEV_COPROPERTY_B,
	managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
};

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

type PqrsBody = { id: string; status: string; routed_to: string; escalation_target: string | null; assignee_user_id: string | null };

async function radicar(subject: string, user = DEV_USER_ALPHA, body: Record<string, unknown> = {}): Promise<PqrsBody> {
	const res = await call("POST", "/v1/pqrs", user, { subject, type_code: "PQRS-PET", ...body });
	expect(res.status).toBe(201);
	return ((await res.json()) as { pqrs: PqrsBody }).pqrs;
}

/** Error text of a failed statement, including the Postgres message in `cause`. "NO ERROR" when it succeeds. */
async function dbError(p: Promise<unknown>): Promise<string> {
	try {
		await p;
	} catch (e) {
		const err = e as { message?: string; cause?: { message?: string } };
		return `${err.cause?.message ?? ""} ${err.message ?? ""}`;
	}
	return "NO ERROR";
}

const ctxA: TenantContext = {
	userId: DEV_USER_ALPHA,
	managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
	copropertyId: DEV_COPROPERTY_A,
	roles: ["admin_ph"],
};

/** Dev rows the FK chain needs: management company, both coproperties, the dev users as Better Auth users. */
async function ensureDevRows(): Promise<void> {
	// Root tenant rows are FORCE RLS (migration 0084): a bare insert violates the policy, so seed through the owner
	// helpers, which set the matching app.*_id scope per row (same rows, same on-conflict-do-nothing semantics).
	await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "M5 persistence fixtures" });
	await ownerInsertCopropertiesLinked(
		[DEV_COPROPERTY_A, DEV_COPROPERTY_B].map((id) => ({
			id,
			managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
			displayName: `M5 fixture ${id.slice(0, 4)}`,
			countryCode: "CO",
		})),
	);
	const now = new Date();
	for (const id of [DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_ZETA, DEV_USER_THETA, DEV_USER_GAMMA, DEV_USER_DELTA, DEV_USER_ETA, DEV_USER_IOTA]) {
		await db
			.insert(user)
			.values({ id, name: `M5 fixture ${id.slice(-4)}`, email: `${id}@m5-fixture.test`, emailVerified: true, createdAt: now, updatedAt: now })
			.onConflictDoNothing();
	}
}

/** Staff membership in coproperty A: the assignee check reads memberships under RLS. */
async function ensureStaffMembership(userId: string, roles: string[]): Promise<void> {
	await ownerTx(DEV_COPROPERTY_A, (tx) =>
		tx
			.insert(memberships)
			.values({ userId, copropertyId: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles })
			.onConflictDoNothing(),
	);
}

/** One unit of coproperty A, optionally linked to a user through person.user_id and an active unit_membership. */
async function createUnit(linkedUserId: string | null): Promise<string> {
	const code = `m5-${crypto.randomUUID().slice(0, 8)}`;
	return ownerTx(DEV_COPROPERTY_A, async (tx) => {
		const [unit] = await tx
			.insert(units)
			.values({ copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: code, unitType: "apartamento", kindCode: "apartamento" })
			.returning({ id: units.id });
		if (!unit) throw new Error("unit insert returned no row");
		if (linkedUserId) {
			// person is unique per (coproperty, user): reuse the resident's row for a second unit.
			const [existing] = await tx
				.select({ id: persons.id })
				.from(persons)
				.where(and(eq(persons.copropertyId, DEV_COPROPERTY_A), eq(persons.userId, linkedUserId)));
			const person =
				existing ??
				(
					await tx
						.insert(persons)
						.values({
							copropertyId: DEV_COPROPERTY_A,
							countryCode: "CO",
							documentType: "CC",
							documentNumber: `m5-${crypto.randomUUID()}`,
							userId: linkedUserId,
							fullName: "Residente M5",
						})
						.returning({ id: persons.id })
				)[0];
			if (!person) throw new Error("person insert returned no row");
			await tx.insert(unitMemberships).values({
				unitId: unit.id,
				personId: person.id,
				copropertyId: DEV_COPROPERTY_A,
				role: "residente",
				validFrom: "2020-01-01",
			});
		}
		return unit.id;
	});
}

beforeAll(async () => {
	await ensureDevRows();
	await ensureStaffMembership(DEV_USER_THETA, ["staff"]);
});

describe("M5 status change: pqrs.case.status_changed.v1 in event_store (T-6)", () => {
	test("a status change writes one event to the case stream, with only identifiers and statuses", async () => {
		const subject = "Humedad en el muro del parqueadero, torre 3";
		const created = await radicar(subject);
		// event_store is never reset and case ids repeat across test runs, so the stream is read before and after.
		const before = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx.select().from(eventStore).where(eq(eventStore.streamId, `pqrs:${created.id}`)),
		);
		const res = await call("PATCH", `/v1/pqrs/${created.id}/status`, DEV_USER_ALPHA, { to_status: "in_progress" });
		expect(res.status).toBe(200);

		const after = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx.select().from(eventStore).where(eq(eventStore.streamId, `pqrs:${created.id}`)),
		);
		expect(after).toHaveLength(before.length + 1);
		const event = after.find((e) => e.streamVersion === before.length + 1);
		expect(event?.type).toBe("pqrs.case.status_changed.v1");
		expect(event?.actorUserId).toBe(DEV_USER_ALPHA);
		expect(event?.countryCode).toBe("CO");
		const payload = event?.payload as Record<string, unknown>;
		expect(Object.keys(payload).sort()).toEqual(["actor", "coproperty_id", "from_status", "pqrs_id", "to_status"]);
		expect(payload).toMatchObject({
			pqrs_id: created.id,
			coproperty_id: DEV_COPROPERTY_A,
			from_status: "open",
			to_status: "in_progress",
			actor: DEV_USER_ALPHA,
		});
		expect(JSON.stringify(payload)).not.toContain("Humedad");
	});

	test("answering a case (the path that closes it) also writes one status_changed event, from the status it had", async () => {
		const created = await radicar("Respuesta que cierra el caso y debe dejar evento de estado");
		const streamOf = () =>
			ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(eventStore).where(eq(eventStore.streamId, `pqrs:${created.id}`)));
		const before = await streamOf();
		const res = await call("POST", `/v1/pqrs/${created.id}/answer`, DEV_USER_ALPHA, { answer: "Respuesta con evento de estado." });
		expect(res.status).toBe(200);

		const after = await streamOf();
		expect(after).toHaveLength(before.length + 1);
		const event = after.find((e) => e.streamVersion === before.length + 1);
		expect(event?.type).toBe("pqrs.case.status_changed.v1");
		expect(event?.actorUserId).toBe(DEV_USER_ALPHA);
		expect(event?.payload).toMatchObject({
			pqrs_id: created.id,
			coproperty_id: DEV_COPROPERTY_A,
			from_status: "open",
			to_status: "closed",
			actor: DEV_USER_ALPHA,
		});
		expect(JSON.stringify(event?.payload)).not.toContain("Respuesta con evento");
	});
});

describe("M5 status change: concurrent PATCHes write one event and no duplicate stream version", () => {
	test("two concurrent PATCHes from the same status: one 200, one 409, one status event", async () => {
		const created = await radicar("Dos cambios de estado simultaneos sobre el mismo caso");
		const streamOf = () =>
			ownerTx(DEV_COPROPERTY_A, (tx) =>
				tx.select().from(eventStore).where(eq(eventStore.streamId, `pqrs:${created.id}`)),
			);
		const before = await streamOf();
		const [a, b] = await Promise.all([
			call("PATCH", `/v1/pqrs/${created.id}/status`, DEV_USER_ALPHA, { to_status: "in_progress" }),
			call("PATCH", `/v1/pqrs/${created.id}/status`, DEV_USER_ALPHA, { to_status: "in_progress" }),
		]);
		expect([a.status, b.status].sort()).toEqual([200, 409]);

		const after = await streamOf();
		expect(after).toHaveLength(before.length + 1);
		const versions = after.map((e) => e.streamVersion);
		expect(new Set(versions).size).toBe(versions.length);
	});
});

describe("M5 status change: a failed event append reverts the status, the history row and the event", () => {
	/** Reads the case status, its status_changed history rows and its event_store stream in one owner transaction. */
	async function caseState(pqrsId: string) {
		return ownerTx(DEV_COPROPERTY_A, async (tx) => {
			const [row] = await tx.select({ status: pqrs.status }).from(pqrs).where(eq(pqrs.id, pqrsId));
			const history = await tx
				.select()
				.from(pqrsEvent)
				.where(and(eq(pqrsEvent.pqrsId, pqrsId), eq(pqrsEvent.kind, "status_changed")));
			const events = await tx.select().from(eventStore).where(eq(eventStore.streamId, `pqrs:${pqrsId}`));
			return { status: row?.status, history: history.length, events: events.length };
		});
	}

	test("without a forced failure, the same call writes the status, one history row and one event", async () => {
		const created = await radicar("Control del cambio de estado sin falla forzada");
		const before = await caseState(created.id);
		const result = await changePqrsStatus(ctxA, created.id, "in_progress");
		expect(result).toMatchObject({ ok: true });
		expect(await caseState(created.id)).toEqual({
			status: "in_progress",
			history: before.history + 1,
			events: before.events + 1,
		});
	});

	test("a failure before the event is appended rolls back the status, the history row and the event", async () => {
		const created = await radicar("Falla forzada al registrar el evento de cambio de estado");
		const before = await caseState(created.id);
		const forced = new Error("forced event append failure");
		await expect(
			changePqrsStatus(ctxA, created.id, "in_progress", {
				beforeEventAppend: async () => {
					throw forced;
				},
			}),
		).rejects.toBe(forced);
		expect(await caseState(created.id)).toEqual(before);
	});

	test("a failure inside appendEvents (stream not at the expected version) rolls back the status, the history row and the event", async () => {
		const created = await radicar("Falla dentro de appendEvents por versión de stream inesperada");
		const before = await caseState(created.id);
		await expect(
			changePqrsStatus(ctxA, created.id, "in_progress", {
				beforeEventAppend: async (tx) => {
					// Real appendEvents, called with a version the stream is not at: its INSERT writes no row and it throws.
					await appendEvents(tx, {
						copropertyId: DEV_COPROPERTY_A,
						countryCode: "CO",
						streamId: `pqrs:${created.id}`,
						expectedVersion: 99,
						events: [{ type: "pqrs.case.status_changed.v1", payload: {} }],
					});
				},
			}),
		).rejects.toBeInstanceOf(StreamVersionConflictError);
		expect(await caseState(created.id)).toEqual(before);
	});
});

describe("M5 persistence: append-only history (pqrs_event)", () => {
	test("each step of a case writes a history row, read back in order", async () => {
		resetDevTenantStore();
		await resetOperationsFixtures();
		const created = await radicar("Caso con historial completo de cinco pasos");
		expect((await call("PATCH", `/v1/pqrs/${created.id}/status`, DEV_USER_ALPHA, { to_status: "in_progress" })).status).toBe(200);
		expect((await call("POST", `/v1/pqrs/${created.id}/assign`, DEV_USER_ALPHA, { assignee_user_id: DEV_USER_THETA })).status).toBe(200);
		expect((await call("POST", `/v1/pqrs/${created.id}/escalate`, DEV_USER_ALPHA, { target_module: "M25" })).status).toBe(200);
		expect((await call("POST", `/v1/pqrs/${created.id}/answer`, DEV_USER_ALPHA, { answer: "Respuesta de fondo firmada por la administración." })).status).toBe(200);

		const res = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ALPHA);
		const body = (await res.json()) as { events: Array<{ kind: string; from_status: string | null; to_status: string | null }> };
		expect(body.events.map((e) => e.kind)).toEqual(["created", "status_changed", "assigned", "escalated", "answered", "status_changed"]);
		expect(body.events[1]).toMatchObject({ from_status: "open", to_status: "in_progress" });
		expect(body.events[5]).toMatchObject({ from_status: "in_progress", to_status: "closed" });
	});

	test("the app role cannot UPDATE or DELETE history rows (no grant)", async () => {
		const created = await radicar("Caso para probar que el historial no se edita");
		const update = await dbError(
			withTenantContext(scopeA, (tx) => tx.execute(sql`update pqrs_event set kind = kind where pqrs_id = ${created.id}`)),
		);
		expect(update).toMatch(/permission denied/);
		const del = await dbError(
			withTenantContext(scopeA, (tx) => tx.execute(sql`delete from pqrs_event where pqrs_id = ${created.id}`)),
		);
		expect(del).toMatch(/permission denied/);
	});

	test("even the table owner cannot UPDATE or DELETE history rows (append-only trigger)", async () => {
		const created = await radicar("Caso para probar el disparador de solo anexar");
		const update = await dbError(
			ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`update pqrs_event set kind = kind where pqrs_id = ${created.id}`)),
		);
		expect(update).toMatch(/pqrs_event is append-only/);
		const del = await dbError(
			ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`delete from pqrs_event where pqrs_id = ${created.id}`)),
		);
		expect(del).toMatch(/pqrs_event is append-only/);
	});

	test("column-level grants: the app role changes only the workflow columns of a case", async () => {
		const created = await radicar("Caso para probar los permisos por columna");
		const subject = await dbError(
			withTenantContext(scopeA, (tx) => tx.execute(sql`update pqrs set subject = 'otro' where id = ${created.id}`)),
		);
		expect(subject).toMatch(/permission denied/);
		const radicado = await dbError(
			withTenantContext(scopeA, (tx) => tx.execute(sql`update pqrs set radicado_number = 999 where id = ${created.id}`)),
		);
		expect(radicado).toMatch(/permission denied/);
		const status = await dbError(
			withTenantContext(scopeA, (tx) => tx.execute(sql`update pqrs set status = status where id = ${created.id}`)),
		);
		expect(status).toBe("NO ERROR");
	});
});

describe("M5 cross-tenant: history, assign, answer and escalate (G-TENANT)", () => {
	test("coproperty B reads no history rows of a case in A (RLS, filtered by case id only)", async () => {
		const inA = await radicar("Caso privado de la copropiedad A con historial");
		const rows = await withTenantContext(scopeB, (tx) =>
			tx.select().from(pqrsEvent).where(eq(pqrsEvent.pqrsId, inA.id)),
		);
		expect(rows).toHaveLength(0);
	});

	test("coproperty B cannot insert a history row under coproperty A (WITH CHECK)", async () => {
		const inA = await radicar("Caso que B intenta anotar en A");
		const err = await dbError(
			withTenantContext(scopeB, (tx) =>
				tx.insert(pqrsEvent).values({
					copropertyId: DEV_COPROPERTY_A,
					pqrsId: inA.id,
					kind: "created",
					actorUserId: DEV_USER_BETA,
					detail: {},
				}),
			),
		);
		expect(err).toMatch(/row-level security/);
	});

	test("the admin of B cannot assign, answer or escalate a case of A, and nothing in A changes", async () => {
		const inA = await radicar("Caso de A que el admin de B no debe tocar");
		const headersB = DEV_COPROPERTY_B;
		const streamBefore = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx.select().from(eventStore).where(eq(eventStore.streamId, `pqrs:${inA.id}`)),
		);
		const assign = await call("POST", `/v1/pqrs/${inA.id}/assign`, DEV_USER_BETA, { assignee_user_id: DEV_USER_THETA }, headersB);
		const answer = await call("POST", `/v1/pqrs/${inA.id}/answer`, DEV_USER_BETA, { answer: "Respuesta ajena" }, headersB);
		const escalate = await call("POST", `/v1/pqrs/${inA.id}/escalate`, DEV_USER_BETA, { target_module: "M25" }, headersB);
		expect([assign.status, answer.status, escalate.status]).toEqual([404, 404, 404]);

		const stillOpen = await call("GET", `/v1/pqrs/${inA.id}`, DEV_USER_ALPHA);
		expect(await stillOpen.json()).toMatchObject({ pqrs: { status: "open", assignee_user_id: null, escalation_target: null, answer_text: null } });

		const escalations = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx.select().from(eventStore).where(eq(eventStore.streamId, `pqrs:${inA.id}`)),
		);
		expect(escalations).toHaveLength(streamBefore.length);
	});

	test("the staff of A cannot read a case of B by id (404, not 403: the case does not exist for A)", async () => {
		const made = await call("POST", "/v1/pqrs", DEV_USER_BETA, { subject: "Caso de B visto desde A", type_code: "PQRS-PET" }, DEV_COPROPERTY_B);
		expect(made.status).toBe(201);
		const inB = ((await made.json()) as { pqrs: PqrsBody }).pqrs;
		const res = await call("GET", `/v1/pqrs/${inB.id}`, DEV_USER_THETA, undefined, DEV_COPROPERTY_A);
		expect(res.status).toBe(404);
	});

	test("coproperty A cannot read or change the status of a case of B: no row, not_found, no event written", async () => {
		const made = await call("POST", "/v1/pqrs", DEV_USER_BETA, { subject: "Caso de B que A intenta cambiar de estado", type_code: "PQRS-PET" }, DEV_COPROPERTY_B);
		expect(made.status).toBe(201);
		const inB = ((await made.json()) as { pqrs: PqrsBody }).pqrs;
		const streamOfB = () =>
			ownerTx(DEV_COPROPERTY_B, (tx) => tx.select().from(eventStore).where(eq(eventStore.streamId, `pqrs:${inB.id}`)));
		const streamBefore = await streamOfB();

		// read through A's tenant context: RLS and the coproperty filter hide B's case
		const visibleToA = await withTenantContext(scopeA, (tx) => tx.select().from(pqrs).where(eq(pqrs.id, inB.id)));
		expect(visibleToA).toHaveLength(0);

		// change through A's tenant context (the store path behind PATCH /v1/pqrs/:id/status)
		expect(await changePqrsStatus(ctxA, inB.id, "in_progress")).toEqual({ ok: false, code: "not_found" });
		const httpPatch = await call("PATCH", `/v1/pqrs/${inB.id}/status`, DEV_USER_ALPHA, { to_status: "in_progress" }, DEV_COPROPERTY_A);
		expect(httpPatch.status).toBe(404);

		// B's case is untouched: same status, no status_changed history row, no new event
		const [caseB] = await ownerTx(DEV_COPROPERTY_B, (tx) => tx.select({ status: pqrs.status }).from(pqrs).where(eq(pqrs.id, inB.id)));
		expect(caseB?.status).toBe("open");
		const historyB = await ownerTx(DEV_COPROPERTY_B, (tx) =>
			tx.select().from(pqrsEvent).where(and(eq(pqrsEvent.pqrsId, inB.id), eq(pqrsEvent.kind, "status_changed"))),
		);
		expect(historyB).toHaveLength(0);
		expect(await streamOfB()).toHaveLength(streamBefore.length);
	});
});

describe("M5 role gates for assign, answer and escalate (spec section 3, D-12)", () => {
	test("a residente cannot assign, answer or escalate", async () => {
		const created = await radicar("Caso que el residente no gobierna");
		expect((await call("POST", `/v1/pqrs/${created.id}/assign`, DEV_USER_ZETA, { assignee_user_id: DEV_USER_THETA })).status).toBe(403);
		expect((await call("POST", `/v1/pqrs/${created.id}/answer`, DEV_USER_ZETA, { answer: "No debería" })).status).toBe(403);
		expect((await call("POST", `/v1/pqrs/${created.id}/escalate`, DEV_USER_ZETA, { target_module: "M25" })).status).toBe(403);
	});

	test("the council cannot assign, answer or escalate", async () => {
		const created = await radicar("Caso que el consejo solo lee");
		for (const [path, body] of [
			[`/v1/pqrs/${created.id}/assign`, { assignee_user_id: DEV_USER_THETA }],
			[`/v1/pqrs/${created.id}/answer`, { answer: "No debería" }],
			[`/v1/pqrs/${created.id}/escalate`, { target_module: "M25" }],
		] as const) {
			expect((await call("POST", path, DEV_USER_GAMMA, body)).status).toBe(403);
		}
	});

	test("staff may escalate but may not answer (only admin_ph writes the final answer)", async () => {
		const created = await radicar("Caso que el staff escala y no responde");
		expect((await call("POST", `/v1/pqrs/${created.id}/answer`, DEV_USER_THETA, { answer: "Respuesta de staff" })).status).toBe(403);
		const esc = await call("POST", `/v1/pqrs/${created.id}/escalate`, DEV_USER_THETA, { target_module: "M21" });
		expect(esc.status).toBe(200);
		expect(await esc.json()).toMatchObject({ pqrs: { escalation_target: "M21" } });
	});

	test("admin_ph answers: the case closes, the answer is kept, and a second answer is refused", async () => {
		const created = await radicar("Caso con respuesta humana");
		const answer = await call("POST", `/v1/pqrs/${created.id}/answer`, DEV_USER_ALPHA, { answer: "  Respuesta firmada.  " });
		expect(answer.status).toBe(200);
		expect(await answer.json()).toMatchObject({ pqrs: { status: "closed", answer_text: "Respuesta firmada." } });
		const again = await call("POST", `/v1/pqrs/${created.id}/answer`, DEV_USER_ALPHA, { answer: "Otra" });
		expect(again.status).toBe(409);
		expect(await again.json()).toMatchObject({ error: "pqrs_closed" });
	});

	test("an empty answer is refused with 400 and the case stays open", async () => {
		const created = await radicar("Caso con respuesta vacía");
		const res = await call("POST", `/v1/pqrs/${created.id}/answer`, DEV_USER_ALPHA, { answer: "   " });
		expect(res.status).toBe(400);
		expect(await res.json()).toMatchObject({ error: "invalid_answer" });
		expect((await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ALPHA)).status).toBe(200);
	});

	test("assignment accepts only staff or admin_ph members of the coproperty", async () => {
		const created = await radicar("Caso para asignar");
		const notStaff = await call("POST", `/v1/pqrs/${created.id}/assign`, DEV_USER_ALPHA, { assignee_user_id: DEV_USER_ZETA });
		expect(notStaff.status).toBe(422);
		expect(await notStaff.json()).toMatchObject({ error: "assignee_not_eligible" });

		const ok = await call("POST", `/v1/pqrs/${created.id}/assign`, DEV_USER_ALPHA, { assignee_user_id: DEV_USER_THETA });
		expect(ok.status).toBe(200);
		expect(await ok.json()).toMatchObject({ pqrs: { assignee_user_id: DEV_USER_THETA } });
	});

	test("a closed case cannot be assigned or escalated", async () => {
		const created = await radicar("Caso ya cerrado");
		await call("PATCH", `/v1/pqrs/${created.id}/status`, DEV_USER_ALPHA, { to_status: "closed" });
		expect((await call("POST", `/v1/pqrs/${created.id}/assign`, DEV_USER_ALPHA, { assignee_user_id: DEV_USER_THETA })).status).toBe(409);
		expect((await call("POST", `/v1/pqrs/${created.id}/escalate`, DEV_USER_ALPHA, { target_module: "M25" })).status).toBe(409);
	});
});

describe("M5 escalation: pqrs.case.escalated.v1 in event_store (D-1, D-2)", () => {
	test("an escalation keeps the M5 radicado, writes the minimal event, and happens once", async () => {
		const subject = "Filtración de agua en el garaje, bloque 2";
		const created = await radicar(subject);
		// event_store is never reset and case ids repeat across test runs, so the stream is read before and after.
		const streamOf = () =>
			ownerTx(DEV_COPROPERTY_A, (tx) =>
				tx.select().from(eventStore).where(eq(eventStore.streamId, `pqrs:${created.id}`)),
			);
		const before = await streamOf();
		const res = await call("POST", `/v1/pqrs/${created.id}/escalate`, DEV_USER_ALPHA, { target_module: "M21" });
		expect(res.status).toBe(200);
		const body = (await res.json()) as { pqrs: PqrsBody & { radicado_number: number } };
		expect(body.pqrs).toMatchObject({ id: created.id, escalation_target: "M21" });

		const after = await streamOf();
		expect(after).toHaveLength(before.length + 1);
		const event = after.find((e) => e.streamVersion === before.length + 1);
		expect(event?.type).toBe("pqrs.case.escalated.v1");
		expect(event?.streamVersion).toBe(before.length + 1);
		expect(event?.actorUserId).toBe(DEV_USER_ALPHA);
		expect(event?.countryCode).toBe("CO");
		const payload = event?.payload as Record<string, unknown>;
		expect(Object.keys(payload).sort()).toEqual(["actor", "coproperty_id", "occurred_at", "pqrs_id", "radicado_number", "target_module"]);
		expect(payload).toMatchObject({ pqrs_id: created.id, coproperty_id: DEV_COPROPERTY_A, target_module: "M21", actor: DEV_USER_ALPHA });
		expect(JSON.stringify(payload)).not.toContain("Filtración");

		const again = await call("POST", `/v1/pqrs/${created.id}/escalate`, DEV_USER_ALPHA, { target_module: "M25" });
		expect(again.status).toBe(409);
		expect(await again.json()).toMatchObject({ error: "already_escalated" });
	});

	test("the target must be another module: M5 and unknown modules are refused", async () => {
		const created = await radicar("Caso para destino inválido");
		for (const target of ["M5", "M99", undefined]) {
			const res = await call("POST", `/v1/pqrs/${created.id}/escalate`, DEV_USER_ALPHA, { target_module: target });
			expect(res.status).toBe(400);
			expect(await res.json()).toMatchObject({ error: "invalid_target" });
		}
	});

	test("the history of an escalation records the target module", async () => {
		const created = await radicar("Caso con historial de escalamiento");
		await call("POST", `/v1/pqrs/${created.id}/escalate`, DEV_USER_ALPHA, { target_module: "M25" });
		const res = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ALPHA);
		const body = (await res.json()) as { events: Array<{ kind: string; detail: Record<string, unknown> }> };
		expect(body.events.find((e) => e.kind === "escalated")?.detail).toEqual({ target_module: "M25" });
	});
});

describe("M5 deadlines: business days in Bogota time with the Colombia calendar (D-5, RN-7)", () => {
	test("a Friday radicado at 10:00 Bogota is due 15 business days later, skipping Christmas and New Year", async () => {
		const ctx: TenantContext = { ...ctxA };
		// 2026-12-11 15:00 UTC is 10:00 in Bogota (UTC-5, no daylight saving).
		const created = await createPqrs(ctx, "Plazo de prueba viernes", "PQRS-PET", "M5", {
			receivedAt: new Date("2026-12-11T15:00:00.000Z"),
		});
		const row = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(pqrs).where(and(eq(pqrs.id, created.id), eq(pqrs.copropertyId, DEV_COPROPERTY_A))));
		expect(row[0]).toMatchObject({ responseDaysBusiness: 15, dueAt: "2027-01-05" });
	});

	test("the Bogota date decides the count: 03:00 UTC on Friday is still Thursday evening in Bogota", async () => {
		const created = await createPqrs(ctxA, "Plazo de prueba jueves noche", "PQRS-PET", "M5", {
			receivedAt: new Date("2026-12-11T03:00:00.000Z"),
		});
		const row = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(pqrs).where(and(eq(pqrs.id, created.id), eq(pqrs.copropertyId, DEV_COPROPERTY_A))));
		expect(row[0]).toMatchObject({ dueAt: "2027-01-04" });
	});

	test("the snapshot of received_at and the response days is stored, and not sent by the API", async () => {
		const created = await createPqrs(ctxA, "Plazo de prueba snapshot", "PQRS-DEN", "M25", {
			receivedAt: new Date("2026-12-11T15:00:00.000Z"),
		});
		const row = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(pqrs).where(and(eq(pqrs.id, created.id), eq(pqrs.copropertyId, DEV_COPROPERTY_A))));
		expect(row[0]?.receivedAt.toISOString()).toBe("2026-12-11T15:00:00.000Z");
		expect(row[0]?.responseDaysBusiness).toBe(10);
		const api = await call("GET", `/v1/pqrs/${created.id}`, DEV_USER_ALPHA);
		const text = JSON.stringify(await api.json());
		expect(text).not.toContain("due_at");
		expect(text).not.toContain("response_days_business");
		expect(text).not.toContain("received_at");
	});
});

describe("M5 user -> unit link (M1: person.user_id + unit_membership)", () => {
	test("unitsOfUser returns only the active units of the user in that coproperty", async () => {
		const linked = await createUnit(DEV_USER_ZETA);
		const other = await createUnit(null);
		const mine = await unitsOfUser(DEV_USER_ZETA, DEV_COPROPERTY_A);
		expect(mine).toContain(linked);
		expect(mine).not.toContain(other);
		expect(await unitsOfUser(DEV_USER_ZETA, DEV_COPROPERTY_B)).toEqual([]);
		expect(await unitsOfUser(DEV_USER_BETA, DEV_COPROPERTY_A)).toEqual([]);
	});

	test("a resident may radicar naming a unit they live in; another unit is refused with 403 unit_not_linked", async () => {
		const linked = await createUnit(DEV_USER_ZETA);
		const other = await createUnit(null);
		const ok = await radicar("Caso desde mi unidad", DEV_USER_ZETA, { unit_id: linked });
		expect(ok.id).toBeDefined();
		const row = await ownerTx(DEV_COPROPERTY_A, (tx) => tx.select().from(pqrs).where(and(eq(pqrs.id, ok.id), eq(pqrs.copropertyId, DEV_COPROPERTY_A))));
		expect(row[0]).toMatchObject({ unitId: linked, requesterUserId: DEV_USER_ZETA });

		const refused = await call("POST", "/v1/pqrs", DEV_USER_ZETA, { subject: "Caso de otra unidad", type_code: "PQRS-PET", unit_id: other });
		expect(refused.status).toBe(403);
		expect(await refused.json()).toMatchObject({ error: "unit_not_linked" });
	});

	test("admin_ph may name any unit of the coproperty; a malformed unit id is refused with 400", async () => {
		const unit = await createUnit(null);
		const ok = await radicar("Caso del administrador para una unidad", DEV_USER_ALPHA, { unit_id: unit });
		expect(ok).toBeDefined();
		const bad = await call("POST", "/v1/pqrs", DEV_USER_ALPHA, { subject: "Unidad malformada", type_code: "PQRS-PET", unit_id: "no-es-uuid" });
		expect(bad.status).toBe(400);
		expect(await bad.json()).toMatchObject({ error: "invalid_unit" });
	});

	test("a unit of coproperty A cannot be named by a case of coproperty B (composite FK)", async () => {
		const unitInA = await createUnit(null);
		const err = await dbError(
			withTenantContext(scopeB, (tx) =>
				tx.insert(pqrs).values({
					copropertyId: DEV_COPROPERTY_B,
					radicadoNumber: 900,
					subject: "Unidad ajena",
					typeCode: "PQRS-PET",
					routedTo: "M5",
					status: "open",
					receivedAt: new Date(),
					responseDaysBusiness: 15,
					unitId: unitInA,
				}),
			),
		);
		expect(err).toMatch(/pqrs_unit_fk|foreign key/);
	});
});

describe("M5 role access to the case list after the migration", () => {
	test("admin_ph and the council keep the list; a director has no access", async () => {
		for (const u of [DEV_USER_ALPHA, DEV_USER_GAMMA]) {
			const list = await call("GET", "/v1/pqrs", u);
			expect(list.status).toBe(200);
		}
		expect((await call("GET", "/v1/pqrs", DEV_USER_IOTA)).status).toBe(403);
	});
});
