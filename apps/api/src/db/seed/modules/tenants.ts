// Tenants: two administradoras (A with copropiedades A and B, B with copropiedad C) and their ACTIVE links. Idempotent.
import {
	ownerInsertCoproperties,
	ownerInsertManagementCompanies,
	ownerLinkActive,
} from "../../../tenant/owner-write.ts";
import { CO_A, CO_B, CO_C, CO_D, MC_A, MC_B } from "../context.ts";

export async function seedTenants(): Promise<void> {
	// Root rows carry their tenant key as their id: under FORCE RLS (migration 0083) each one is written in its own scope.
	await ownerInsertManagementCompanies([
		{ id: MC_A, legalName: "Administradora Dev S.A.S." },
		{ id: MC_B, legalName: "Administración Demo Norte Ltda." },
	]);
	await ownerInsertCoproperties([
		{
			id: CO_A,
			managementCompanyId: MC_A,
			displayName: "Conjunto Residencial Dev A",
			countryCode: "CO",
		},
		{
			id: CO_B,
			managementCompanyId: MC_A,
			displayName: "Conjunto Residencial Dev B",
			countryCode: "CO",
		},
		{
			id: CO_C,
			managementCompanyId: MC_B,
			displayName: "Edificio Demo Norte",
			countryCode: "CO",
		},
		{
			id: CO_D,
			managementCompanyId: MC_A,
			displayName: "Conjunto Residencial Demo Sur",
			countryCode: "CO",
		},
	]);
	// Memberships may name a management company only while this link is ACTIVE (migration 0085). CO_D is set to
	// SUSPENDED by the memberships module, after its membership is written.
	await ownerLinkActive(CO_A, MC_A);
	await ownerLinkActive(CO_B, MC_A);
	await ownerLinkActive(CO_C, MC_B);
	await ownerLinkActive(CO_D, MC_A);
}
