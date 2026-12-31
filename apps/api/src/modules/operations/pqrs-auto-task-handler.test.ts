// #347: the role gate of POST /v1/pqrs decides autoWorkTask (handlers.ts, workTaskScope(roles, true)). Admin_ph routes a
// maintenance case to M11 and gets its task; porteria routes the same case and gets none. Coproperty B cannot create a
// task for A's case through POST /v1/pqrs/:id/work-task. Needs TEST_DATABASE_URL (Postgres).
import { beforeEach, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { workTask } from "../../db/schema.ts";
import {
	DEV_COPROPERTY_A,
	DEV_COPROPERTY_B,
	DEV_MANAGEMENT_COMPANY_ID,
	DEV_USER_ALPHA,
	DEV_USER_BETA,
	DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";
import { createPqrs } from "./store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

const ctxA: TenantContext = {
	userId: DEV_USER_ALPHA,
	managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
	copropertyId: DEV_COPROPERTY_A,
	roles: [Role.ADMIN_PH],
};

function tasksOfCase(pqrsId: string) {
	return withTenantContext(ctxA, (tx) =>
		tx
			.select()
			.from(workTask)
			.where(and(eq(workTask.copropertyId, DEV_COPROPERTY_A), eq(workTask.pqrsId, pqrsId))),
	);
}

function postCase(userId: string, copropertyId: string, subject: string): Request {
	return new Request("http://localhost/v1/pqrs", {
		method: "POST",
		headers: { "x-dev-user-id": userId, "x-coproperty-id": copropertyId, "content-type": "application/json" },
		body: JSON.stringify({ subject, type_code: "PQRS-QUE" }),
	});
}

function postWorkTaskAs(userId: string, copropertyId: string, pqrsId: string): Request {
	return new Request(`http://localhost/v1/pqrs/${pqrsId}/work-task`, {
		method: "POST",
		headers: { "x-dev-user-id": userId, "x-coproperty-id": copropertyId, "content-type": "application/json" },
		body: JSON.stringify({ priority: "routine" }),
	});
}

const SUBJECT = "Filtración de agua en el garaje";

describe.skipIf(!DB_TESTS)("POST /v1/pqrs role gate for automatic M11 tasks (#347)", () => {
	beforeEach(resetOperationsFixtures);

	test("admin_ph routing to M11 gets the task created with the case", async () => {
		const res = await app.handle(postCase(DEV_USER_ALPHA, DEV_COPROPERTY_A, SUBJECT));
		expect(res.status).toBe(201);
		const { pqrs } = (await res.json()) as { pqrs: { id: string; routed_to: string } };
		expect(pqrs.routed_to).toBe("M11");
		expect(await tasksOfCase(pqrs.id)).toHaveLength(1);
	});

	test("a resident routing the same case gets no task (no task scope)", async () => {
		const res = await app.handle(postCase(DEV_USER_ZETA, DEV_COPROPERTY_A, SUBJECT));
		expect(res.status).toBe(201);
		const { pqrs } = (await res.json()) as { pqrs: { id: string; routed_to: string } };
		expect(pqrs.routed_to).toBe("M11");
		expect(await tasksOfCase(pqrs.id)).toHaveLength(0);
	});

	test("coproperty B cannot create a task for a case of A (404, no task written)", async () => {
		const pqrs = await createPqrs(ctxA, SUBJECT, "PQRS-QUE", "M11");
		const res = await app.handle(postWorkTaskAs(DEV_USER_BETA, DEV_COPROPERTY_B, pqrs.id));
		expect(res.status).toBe(404);
		expect(await tasksOfCase(pqrs.id)).toHaveLength(0);
	});
});
