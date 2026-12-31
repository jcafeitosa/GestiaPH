// #286: coproperty lock modes. An exclusive holder makes a shared or exclusive locker wait; shared holders run together.
// Needs TEST_DATABASE_URL (Postgres). The waits are bounded by database round trips, not timers.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import {
	ADMIN_USER,
	ensureTenants,
	tenantCtx,
} from "../modules/operations/convivencia-fixtures.ts";
import { lockCoproperty } from "./coproperty-lock.ts";
import { DEV_COPROPERTY_A } from "./dev-store.ts";
import { withTenantContext } from "./rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const ctxA = tenantCtx(ADMIN_USER, DEV_COPROPERTY_A, ["admin_ph"]);

beforeAll(async () => {
	if (!DB_TESTS) return;
	await ensureTenants();
});

/** Holds the coproperty lock of A in mode until released. */
function hold(mode: "exclusive" | "shared") {
	const acquired = Promise.withResolvers<void>();
	const gate = Promise.withResolvers<void>();
	const holder = withTenantContext(ctxA, async (tx) => {
		await lockCoproperty(tx, DEV_COPROPERTY_A, mode);
		acquired.resolve();
		await gate.promise;
	});
	return { acquired: acquired.promise, release: () => gate.resolve(), holder };
}

/** Bounded wait until a locker of the coproperty row is blocked on it. */
async function untilLockerBlocked(lockClause: string): Promise<void> {
	for (let attempt = 0; attempt < 10_000; attempt++) {
		const blocked = await db.execute(
			sql`select pid from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and wait_event_type = 'Lock' and query like ${`%coproperties%${lockClause}%`}`,
		);
		if (blocked.length > 0) return;
	}
	throw new Error(
		`no locker with "${lockClause}" blocked on the coproperty row`,
	);
}

describe.skipIf(!DB_TESTS)("coproperty lock modes (#286)", () => {
	test("two shared holders run together", async () => {
		const first = hold("shared");
		await first.acquired;
		const second = hold("shared");
		try {
			await second.acquired; // would never resolve if the second shared locker waited on the first
		} finally {
			first.release();
			second.release();
			await Promise.all([first.holder, second.holder]);
		}
	});

	test("a shared locker waits while an exclusive holder has the row", async () => {
		const excl = hold("exclusive");
		await excl.acquired;
		const waiter = withTenantContext(ctxA, (tx) =>
			lockCoproperty(tx, DEV_COPROPERTY_A, "shared"),
		);
		let done = false;
		waiter.then(() => (done = true));
		try {
			await untilLockerBlocked("for share");
			expect(done).toBe(false);
		} finally {
			excl.release();
			await excl.holder;
			await waiter;
		}
	});

	test("an exclusive locker waits while a shared holder has the row", async () => {
		const shared = hold("shared");
		await shared.acquired;
		const waiter = withTenantContext(ctxA, (tx) =>
			lockCoproperty(tx, DEV_COPROPERTY_A, "exclusive"),
		);
		let done = false;
		waiter.then(() => (done = true));
		try {
			await untilLockerBlocked("no key update");
			expect(done).toBe(false);
		} finally {
			shared.release();
			await shared.holder;
			await waiter;
		}
	});
});
