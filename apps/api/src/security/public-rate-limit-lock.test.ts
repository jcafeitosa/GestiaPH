// #286: the public quota's lock is one of 1024 owner-only buckets (migration 0155), not an advisory key. Two quota
// updates on one bucket serialize; another bucket is not blocked. Needs TEST_DATABASE_URL (Postgres). Waits are bounded
// by database round trips, not timers.
import { describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { RATE_LIMIT_BUCKETS, rateLimitBucketOf } from "./public-rate-limit.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

function holdBucket(bucket: number) {
	const acquired = Promise.withResolvers<void>();
	const gate = Promise.withResolvers<void>();
	const holder = db.transaction(async (tx) => {
		await tx.execute(sql`select public.lock_rate_limit_bucket(${bucket})`);
		acquired.resolve();
		await gate.promise;
	});
	return { acquired: acquired.promise, release: () => gate.resolve(), holder };
}

async function untilBucketWaiter(): Promise<void> {
	for (let attempt = 0; attempt < 10_000; attempt++) {
		const blocked = await db.execute(
			sql`select pid from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and wait_event_type = 'Lock' and query like '%lock_rate_limit_bucket%'`,
		);
		if (blocked.length > 0) return;
	}
	throw new Error("no quota caller blocked on its bucket");
}

describe("quota bucket mapping (#286)", () => {
	test("a key maps to a stable bucket inside the fixed range", () => {
		const a = rateLimitBucketOf("vendor:203.0.113.7:quote");
		expect(a).toBe(rateLimitBucketOf("vendor:203.0.113.7:quote"));
		expect(a).toBeGreaterThanOrEqual(0);
		expect(a).toBeLessThan(RATE_LIMIT_BUCKETS);
	});
});

describe.skipIf(!DB_TESTS)("public quota bucket lock (#286)", () => {
	test("the 1024 buckets exist once each", async () => {
		const [row] = await db.execute<{ n: number }>(
			sql`select count(*)::int as n from public.rate_limit_lock_bucket`,
		);
		expect(row?.n).toBe(RATE_LIMIT_BUCKETS);
	});

	test("the auth role runs the quota, the app roles and PUBLIC cannot read the buckets", async () => {
		const [row] = await db.execute<{
			auth_exec: boolean;
			app_exec: boolean;
			pub_exec: boolean;
			pub_select: boolean;
			app_select: boolean;
			api_select: boolean;
			auth_select: boolean;
		}>(sql`
			select
			  has_function_privilege('gestiaph_auth', 'public.lock_rate_limit_bucket(integer)', 'EXECUTE') as auth_exec,
			  has_function_privilege('gestiaph_app', 'public.lock_rate_limit_bucket(integer)', 'EXECUTE') as app_exec,
			  has_function_privilege('public', 'public.lock_rate_limit_bucket(integer)', 'EXECUTE') as pub_exec,
			  has_table_privilege('public', 'public.rate_limit_lock_bucket', 'SELECT') as pub_select,
			  has_table_privilege('gestiaph_app', 'public.rate_limit_lock_bucket', 'SELECT') as app_select,
			  has_table_privilege('gestiaph_api', 'public.rate_limit_lock_bucket', 'SELECT') as api_select,
			  has_table_privilege('gestiaph_auth', 'public.rate_limit_lock_bucket', 'SELECT') as auth_select`);
		expect(row?.auth_exec).toBe(true);
		expect(row?.app_exec).toBe(true);
		expect(row?.pub_exec).toBe(false);
		expect(row?.pub_select).toBe(false);
		expect(row?.app_select).toBe(false);
		expect(row?.api_select).toBe(false);
		expect(row?.auth_select).toBe(false);
	});

	test("a second quota update on the same bucket waits for the first", async () => {
		const bucket = rateLimitBucketOf("public-quota-lock-test-same");
		const first = holdBucket(bucket);
		await first.acquired;
		let done = false;
		const second = db
			.transaction((tx) =>
				tx.execute(sql`select public.lock_rate_limit_bucket(${bucket})`),
			)
			.then(() => {
				done = true;
			});
		try {
			await untilBucketWaiter();
			expect(done).toBe(false);
		} finally {
			first.release();
			await first.holder;
			await second;
		}
	});

	test("an update on another bucket does not wait", async () => {
		const busy = rateLimitBucketOf("public-quota-lock-test-busy");
		const other = (busy + 1) % RATE_LIMIT_BUCKETS;
		const first = holdBucket(busy);
		await first.acquired;
		try {
			await db.transaction((tx) =>
				tx.execute(sql`select public.lock_rate_limit_bucket(${other})`),
			);
		} finally {
			first.release();
			await first.holder;
		}
	});
});
