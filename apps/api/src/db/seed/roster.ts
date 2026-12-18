// Pure demo roster: stable tenant ids, demo logins and the tenant the module fixtures write to. No side effects, so a
// test can import it without the seed guards (context.ts) or the database. Values only; the seed reads them.
import { COPROPERTY_ROLE_IDS, MANAGEMENT_COMPANY_ROLE_IDS } from "../../auth/roles.ts";

/** Administradora A (tenant A: copropiedades A and B). */
export const MC_A = "11111111-1111-4111-8111-111111111111";
/** Administradora B (tenant B: copropiedad C). */
export const MC_B = "44444444-4444-4444-8444-444444444444";
export const CO_A = "22222222-2222-4222-8222-222222222222";
export const CO_B = "33333333-3333-4333-8333-333333333333";
export const CO_C = "55555555-5555-4555-8555-555555555555";
/** Copropiedad de la administradora A con vínculo SUSPENDIDO: muestra el estado del vínculo en la sesión (#598). */
export const CO_D = "66666666-6666-4666-8666-666666666666";

export type DemoUserKey =
	| "copropietarioA"
	| "copropietarioB"
	| "staffA"
	| "accountantA"
	| "adminA"
	| "porteriaA"
	| "residenteA"
	| "adminC"
	| "copropietarioC"
	| "copropietarioSuspendido"
	| "directorA"
	| "presidenteA"
	| "consejeroA"
	| "tesoreroA"
	| "secretarioA"
	| "revisorFiscalA"
	| "owner";

/** Membership a demo user holds: the role list and the coproperty and administradora it belongs to. */
export type DemoMembership = {
	key: DemoUserKey;
	copropertyId: string;
	managementCompanyId: string;
	roles: string[];
};

export const DEMO_MEMBERSHIPS: DemoMembership[] = [
	{
		key: "copropietarioA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["copropietario"],
	},
	{
		key: "copropietarioB",
		copropertyId: CO_B,
		managementCompanyId: MC_A,
		roles: ["copropietario"],
	},
	{
		key: "staffA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["staff"],
	},
	{
		key: "accountantA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["accountant"],
	},
	{
		key: "adminA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["admin_ph"],
	},
	{
		key: "porteriaA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["porteria"],
	},
	{
		key: "residenteA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["residente"],
	},
	{
		key: "adminC",
		copropertyId: CO_C,
		managementCompanyId: MC_B,
		roles: ["admin_ph"],
	},
	{
		key: "copropietarioC",
		copropertyId: CO_C,
		managementCompanyId: MC_B,
		roles: ["copropietario"],
	},
	{
		// Único vínculo de este usuario: la copropiedad tiene el vínculo SUSPENDIDO (memberships.ts).
		key: "copropietarioSuspendido",
		copropertyId: CO_D,
		managementCompanyId: MC_A,
		roles: ["copropietario"],
	},
	// Consejo, director de administradora y revisor fiscal: un login por papel en la copropiedad A.
	{ key: "directorA", copropertyId: CO_A, managementCompanyId: MC_A, roles: ["director"] },
	{ key: "presidenteA", copropertyId: CO_A, managementCompanyId: MC_A, roles: ["presidente_consejo"] },
	{ key: "consejeroA", copropertyId: CO_A, managementCompanyId: MC_A, roles: ["consejero"] },
	{ key: "tesoreroA", copropertyId: CO_A, managementCompanyId: MC_A, roles: ["tesorero_consejo"] },
	{ key: "secretarioA", copropertyId: CO_A, managementCompanyId: MC_A, roles: ["secretario_consejo"] },
	{ key: "revisorFiscalA", copropertyId: CO_A, managementCompanyId: MC_A, roles: ["revisor_fiscal"] },
];

/** Tenant that the module fixtures (pqrs, parcel, operations, governance, signatures) write to: the tenant of the demo logins (FDE-11/12 handoff). */
export const FIXTURE_COPROPERTY_ID: string = CO_A;

/**
 * Roles a demo membership can hold: the RBAC catalog's administradora and copropiedad roles, except supervisor_seguridad.
 * memberships_roles_check (migration 0008) does not accept supervisor_seguridad yet, so it has no demo login (gap, docs/demo/seed-y-usuarios.md).
 */
export const DEMO_ROLES: readonly string[] = [...MANAGEMENT_COMPANY_ROLE_IDS, ...COPROPERTY_ROLE_IDS].filter(
	(role) => role !== "supervisor_seguridad",
);
