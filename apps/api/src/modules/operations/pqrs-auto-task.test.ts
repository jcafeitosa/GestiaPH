// #347: a PQRS routed to M11 creates its maintenance task in the same transaction, when the creator may already create
// maintenance tasks (workTaskScope). Routed elsewhere, or created by a role without that scope, it creates none.
// Needs TEST_DATABASE_URL (Postgres).
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { workTask } from "../../db/schema.ts";
import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import {
	ADMIN_USER,
	ensureTenants,
	tenantCtx,
} from "./convivencia-fixtures.ts";
import { createPqrs, createTaskFromPqrs } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const ctxA = tenantCtx(ADMIN_USER, DEV_COPROPERTY_A, ["admin_ph"]);

beforeAll(async () => {
	if (!DB_TESTS) return;
	await ensureTenants();
});

function tasksOf(pqrsId: string) {
	return withTenantContext(ctxA, (tx) =>
		tx
			.select()
			.from(workTask)
			.where(
				and(
					eq(workTask.copropertyId, DEV_COPROPERTY_A),
					eq(workTask.pqrsId, pqrsId),
				),
			),
	);
}

describe.skipIf(!DB_TESTS)("PQRS routed to M11 creates its task (#347)", () => {
	test("routed to M11 with a creator that may route: exactly one task, with source and pqrs ids, then idempotent", async () => {
		const pqrs = await createPqrs(
			ctxA,
			"Gotera en el techo del salón comunal",
			"PQRS-QUE",
			"M11",
			{
				autoWorkTask: true,
			},
		);
		const tasks = await tasksOf(pqrs.id);
		expect(tasks).toHaveLength(1);
		expect(tasks[0]?.sourceType).toBe("pqrs");
		expect(tasks[0]?.sourceId).toBe(pqrs.id);
		expect(tasks[0]?.priority).toBe("routine");
		expect(tasks[0]?.title).toBe(
			`Atender PQRS radicado ${pqrs.radicado_number}`,
		);

		const again = await createTaskFromPqrs(ctxA, pqrs.id, { priority: "high" });
		expect(again.ok && again.created).toBe(false);
		expect(await tasksOf(pqrs.id)).toHaveLength(1);
	});

	test("routed to M11 by a creator without the scope: no automatic task; the manual route still works", async () => {
		const pqrs = await createPqrs(
			ctxA,
			"Ascensor con ruido al subir",
			"PQRS-QUE",
			"M11",
		);
		expect(await tasksOf(pqrs.id)).toHaveLength(0);
		const manual = await createTaskFromPqrs(ctxA, pqrs.id, {
			priority: "routine",
		});
		expect(manual.ok && manual.created).toBe(true);
	});

	test("routed elsewhere: no task, even with the scope", async () => {
		const pqrs = await createPqrs(
			ctxA,
			"Consulta sobre la administración",
			"PQRS-PET",
			"M5",
			{ autoWorkTask: true },
		);
		expect(await tasksOf(pqrs.id)).toHaveLength(0);
	});
});
