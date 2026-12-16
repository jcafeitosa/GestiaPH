// Demo coverage against a seeded database. Runs only when DEMO_SEED_DATABASE_URL points at a database that already ran the
// seed (the owner role, as in CI). Without it the suite is skipped; it never reads or writes DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { SQL } from "bun";
import { DEMO_ROLES, FIXTURE_COPROPERTY_ID } from "./roster.ts";

const url = process.env.DEMO_SEED_DATABASE_URL ?? "";

describe.skipIf(!url)("demo seed in the database", () => {
	const sql = url ? new SQL(url) : null;

	test("every role of the guion has a login in the seeded database", async () => {
		const rows = await sql!`select unnest(roles) as role from memberships`;
		const covered = new Set(rows.map((row: { role: string }) => row.role));
		expect(DEMO_ROLES.filter((role) => !covered.has(role))).toEqual([]);
	});

	test("the fixture tenant has a login and the PQRS and parcel demo rows", async () => {
		const [logins] = await sql!`select count(*)::int as n from memberships where coproperty_id = ${FIXTURE_COPROPERTY_ID}`;
		const [pqrsRows] = await sql!`select count(*)::int as n from pqrs where coproperty_id = ${FIXTURE_COPROPERTY_ID}`;
		const [parcelRows] = await sql!`select count(*)::int as n from parcel where coproperty_id = ${FIXTURE_COPROPERTY_ID}`;
		expect(logins.n).toBeGreaterThan(0);
		expect(pqrsRows.n).toBeGreaterThan(0);
		expect(parcelRows.n).toBeGreaterThan(0);
	});
});
