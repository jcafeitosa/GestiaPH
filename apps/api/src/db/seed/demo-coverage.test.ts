// Demo coverage, pure checks (no database): every role of the demo guion has a login, and the fixture tenant is one of the logins' tenants.
import { describe, expect, test } from "bun:test";
import { COPROPERTY_ROLE_IDS, MANAGEMENT_COMPANY_ROLE_IDS } from "../../auth/roles.ts";
import { DEMO_MEMBERSHIPS, DEMO_ROLES, FIXTURE_COPROPERTY_ID } from "./roster.ts";

describe("demo roster covers the guion roles", () => {
	test("the demo roles are the 12 membership roles; supervisor_seguridad is the only catalog role left out (schema gap)", () => {
		expect(DEMO_ROLES).toHaveLength(12);
		const catalog = [...MANAGEMENT_COMPANY_ROLE_IDS, ...COPROPERTY_ROLE_IDS];
		expect(catalog.filter((role) => !DEMO_ROLES.includes(role))).toEqual(["supervisor_seguridad"]);
	});

	test("every role has at least one demo login", () => {
		const covered = new Set(DEMO_MEMBERSHIPS.flatMap((m) => m.roles));
		expect(DEMO_ROLES.filter((role) => !covered.has(role))).toEqual([]);
	});

	test("the fixture tenant is a tenant that a demo login belongs to", () => {
		const loginTenants = new Set(DEMO_MEMBERSHIPS.map((m) => m.copropertyId));
		expect(loginTenants.has(FIXTURE_COPROPERTY_ID)).toBe(true);
	});
});
