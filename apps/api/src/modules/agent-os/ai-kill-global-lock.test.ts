// #286: the global AI kill-switch lock is the singleton row of ai_kill_global_lock (migration 0155), taken through
// lock_ai_kill_global. Shared holders (AI guards) run together; an exclusive locker (engage or release) waits for them.
// Needs TEST_DATABASE_URL (Postgres). Waits are bounded by database round trips, not timers.
import { describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

function hold(exclusive: boolean) {
	const acquired = Promise.withResolvers<void>();
	const gate = Promise.withResolvers<void>();
	const holder = db.transaction(async (tx) => {
		await tx.execute(sql`select public.lock_ai_kill_global(${exclusive})`);
		acquired.resolve();
		await gate.promise;
	});
	return { acquired: acquired.promise, release: () => gate.resolve(), holder };
}

async function untilLockerBlocked(): Promise<void> {
	for (let attempt = 0; attempt < 10_000; attempt++) {
		const blocked = await db.execute(
			sql`select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and query like '%lock_ai_kill_global%'`,
		);
		if (blocked.length > 0) return;
	}
	throw new Error("no lock_ai_kill_global caller blocked");
}

describe.skipIf(!DB_TESTS)("global AI kill-switch lock (#286)", () => {
	test("the singleton row exists once, with the fixed key", async () => {
		const rows = await db.execute(
			sql`select scope from public.ai_kill_global_lock`,
		);
		expect(rows.map((r) => (r as { scope: string }).scope)).toEqual(["global"]);
	});

	test("two shared guards run together", async () => {
		const first = hold(false);
		await first.acquired;
		const second = hold(false);
		await second.acquired;
		first.release();
		second.release();
		await Promise.all([first.holder, second.holder]);
	});

	test("an exclusive engage waits while a guard holds the shared lock", async () => {
		const guard = hold(false);
		await guard.acquired;
		let done = false;
		const engage = db
			.transaction((tx) =>
				tx.execute(sql`select public.lock_ai_kill_global(true)`),
			)
			.then(() => {
				done = true;
			});
		await untilLockerBlocked();
		expect(done).toBe(false);
		guard.release();
		await guard.holder;
		await engage;
	});
});
