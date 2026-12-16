import { describe, expect, mock, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { pqrs } from "../../db/schema.ts";
import {
	DEV_COPROPERTY_A,
	DEV_MANAGEMENT_COMPANY_ID,
	DEV_USER_ALPHA,
} from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { changePqrsStatus } from "./store.ts";

// Own file: mock.module replaces appendEvents for every importer in this process,
// so this file must not share a process with tests that expect the real event store.
mock.module("../../events/event-store.ts", () => ({
	appendEvents: async () => {
		throw new Error("injected append failure");
	},
	appendEventsAtCurrentVersion: async () => 0,
	appendEventsWithRetry: async () => 0,
	currentStreamVersion: async () => 0,
}));

const app = createApp();

describe("M5 status change: a failed event append reverts the case update", () => {
	test("status stays open when event_store append fails inside the same transaction", async () => {
		const res = await app.handle(
			new Request("http://localhost/v1/pqrs", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					"x-coproperty-id": DEV_COPROPERTY_A,
					"x-dev-user-id": DEV_USER_ALPHA,
				},
				body: JSON.stringify({
					subject: "Rollback check",
					type_code: "PQRS-PET",
				}),
			}),
		);
		expect(res.status).toBe(201);
		const body: unknown = await res.json();
		if (!body || typeof body !== "object" || !("pqrs" in body))
			throw new Error("POST /v1/pqrs returned no pqrs body");
		const created = body.pqrs as { id: string };

		const ctx: TenantContext = {
			userId: DEV_USER_ALPHA,
			managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
			copropertyId: DEV_COPROPERTY_A,
			roles: ["admin_ph"],
		};
		await expect(
			changePqrsStatus(ctx, created.id, "in_progress"),
		).rejects.toThrow("injected append failure");

		const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx.select().from(pqrs).where(eq(pqrs.id, created.id)),
		);
		expect(rows[0]?.status).toBe("open");
	});
});
