// #286: time-entry writes serialize on the coproperty row lock (lockCoproperty), not on a pg_advisory key that pg_locks
// shows to every role. While another session holds the coproperty row, a mark waits; it proceeds after the holder
// commits. Needs TEST_DATABASE_URL (Postgres).
import { beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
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
import { AttendanceDomainError, recordTimeEntry } from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const ctxA = tenantCtx(ADMIN_USER, DEV_COPROPERTY_A, ["admin_ph"]);

beforeAll(async () => {
	if (!DB_TESTS) return;
	await ensureTenants();
});

/**
 * Bounded wait by database round trips: returns once a backend blocked on a lock is waiting on a statement that
 * is the coproperty lock statement of a mark. Filtering on the statement keeps other tests' waiters from satisfying it.
 */
async function untilMarkBlocked(): Promise<void> {
	for (let attempt = 0; attempt < 10_000; attempt++) {
		const blocked = await db.execute(
			sql`select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and query like '%coproperties%' and query like '%for no key update%'`,
		);
		if (blocked.length > 0) return;
	}
	throw new Error("the mark never blocked on the coproperty lock");
}

describe.skipIf(!DB_TESTS)("attendance time-entry write lock (#286)", () => {
	test("a mark waits while another session holds the coproperty row lock, then is refused by the domain", async () => {
		const acquired = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		const holder = withTenantContext(ctxA, async (tx) => {
			await lockCoproperty(tx, DEV_COPROPERTY_A);
			acquired.resolve();
			await gate.promise;
		});
		try {
			await acquired.promise;
			// A fresh user has no staff row, so the mark must fail with the domain error once it gets the lock.
			const stranger = tenantCtx(randomUUID(), DEV_COPROPERTY_A, ["admin_ph"]);
			const mark = recordTimeEntry(stranger, {} as CreateTimeEntryBody);
			const outcome = mark.then(
				() => "resolved",
				(err: unknown) => err,
			);
			await untilMarkBlocked();
			gate.resolve();
			await holder;
			const result = await outcome;
			expect(result).toBeInstanceOf(AttendanceDomainError);
		} finally {
			gate.resolve();
			await holder.catch(() => undefined);
		}
	});
});
