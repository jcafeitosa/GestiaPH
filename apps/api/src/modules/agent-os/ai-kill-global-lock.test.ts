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

/** Bounded wait: returns once another backend blocks on the function's lock (its own pid is excluded). */
async function untilLockerBlocked(): Promise<void> {
	for (let attempt = 0; attempt < 10_000; attempt++) {
		const blocked = await db.execute(
			sql`select pid from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and wait_event_type = 'Lock' and query like '%lock_ai_kill_global%'`,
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

	test("the app roles and PUBLIC have no table privilege, and only the app roles may execute the function", async () => {
		const [row] = await db.execute<{
			pub_select: boolean;
			app_select: boolean;
			api_select: boolean;
			app_update: boolean;
			app_exec: boolean;
			api_exec: boolean;
			pub_exec: boolean;
			owner_is_owner: boolean;
			is_definer: boolean;
		}>(sql`
			select
			  has_table_privilege('public', 'public.ai_kill_global_lock', 'SELECT') as pub_select,
			  has_table_privilege('gestiaph_app', 'public.ai_kill_global_lock', 'SELECT') as app_select,
			  has_table_privilege('gestiaph_api', 'public.ai_kill_global_lock', 'SELECT') as api_select,
			  has_table_privilege('gestiaph_app', 'public.ai_kill_global_lock', 'UPDATE') as app_update,
			  has_function_privilege('gestiaph_app', 'public.lock_ai_kill_global(boolean)', 'EXECUTE') as app_exec,
			  has_function_privilege('gestiaph_api', 'public.lock_ai_kill_global(boolean)', 'EXECUTE') as api_exec,
			  has_function_privilege('public', 'public.lock_ai_kill_global(boolean)', 'EXECUTE') as pub_exec,
			  (select pg_get_userbyid(proowner) = 'gestiaph_owner' from pg_proc where proname = 'lock_ai_kill_global') as owner_is_owner,
			  (select prosecdef from pg_proc where proname = 'lock_ai_kill_global') as is_definer`);
		expect(row).toBeDefined();
		expect(row?.pub_select).toBe(false);
		expect(row?.app_select).toBe(false);
		expect(row?.api_select).toBe(false);
		expect(row?.app_update).toBe(false);
		expect(row?.pub_exec).toBe(false);
		expect(row?.app_exec).toBe(true);
		expect(row?.api_exec).toBe(false);
		expect(row?.owner_is_owner).toBe(true);
		expect(row?.is_definer).toBe(true);
	});

	test("two shared guards run together", async () => {
		const first = hold(false);
		await first.acquired;
		const second = hold(false);
		try {
			await second.acquired;
		} finally {
			first.release();
			second.release();
			await Promise.all([first.holder, second.holder]);
		}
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
		try {
			await untilLockerBlocked();
			expect(done).toBe(false);
		} finally {
			guard.release();
			await guard.holder;
			await engage;
		}
	});

	test("a shared guard waits while an exclusive engage holds the lock", async () => {
		const engager = hold(true);
		await engager.acquired;
		let done = false;
		const guard = db
			.transaction((tx) =>
				tx.execute(sql`select public.lock_ai_kill_global(false)`),
			)
			.then(() => {
				done = true;
			});
		try {
			await untilLockerBlocked();
			expect(done).toBe(false);
		} finally {
			engager.release();
			await engager.holder;
			await guard;
		}
	});
});
