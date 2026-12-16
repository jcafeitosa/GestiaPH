// #286: time-entry writes serialize on the coproperty row lock (lockCoproperty), not on a pg_advisory key that pg_locks
// shows to every role. While another session holds the coproperty row, a mark waits; it proceeds after the holder
// commits. Needs TEST_DATABASE_URL (Postgres).
import { beforeAll, describe, expect, test } from "bun:test";
import type { CreateTimeEntryBody } from "@gestiaph/contracts/attendance";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { lockCoproperty } from "../../tenant/coproperty-lock.ts";
import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import {
	ADMIN_USER,
	ensureTenants,
	tenantCtx,
} from "../operations/convivencia-fixtures.ts";
import { recordTimeEntry } from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const ctxA = tenantCtx(ADMIN_USER, DEV_COPROPERTY_A, ["admin_ph"]);

beforeAll(async () => {
	if (!DB_TESTS) return;
	await ensureTenants();
});

/** Bounded wait, by database round trips: returns once some backend of this database blocks on a lock. */
async function untilBlockedOnLock(): Promise<void> {
	for (let attempt = 0; attempt < 10_000; attempt++) {
		const blocked = await db.execute(
			sql`select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
		);
		if (blocked.length > 0) return;
	}
	throw new Error("no backend blocked on a lock");
}

describe.skipIf(!DB_TESTS)("attendance time-entry write lock (#286)", () => {
	test("a mark of the coproperty waits while another session holds its row lock", async () => {
		const acquired = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		const holder = withTenantContext(ctxA, async (tx) => {
			await lockCoproperty(tx, DEV_COPROPERTY_A);
			acquired.resolve();
			await gate.promise;
		});
		await acquired.promise;

		let settled = false;
		const mark = recordTimeEntry(ctxA, {} as CreateTimeEntryBody).then(
			() => (settled = true),
			() => (settled = true),
		);
		await untilBlockedOnLock();
		expect(settled).toBe(false);

		gate.resolve();
		await holder;
		await mark;
		expect(settled).toBe(true);
	});
});
