// M52 workforce catalog for each demo coproperty: the two staff teams and their role catalog
// (spec M52: operativo + administrativo_conjunto). Data in español (Colombia). Idempotent: ids are
// derived from the coproperty index and the slot, so a second run hits the same rows.
//
// Demo only: a real tenant still starts with an empty catalog, so production needs a backfill /
// provisioning hook before the personal screen is enabled there (follow-up, not this seed).

import { ownerTx } from "../../../tenant/owner-write.ts";
import { staffRoleCatalog, staffTeams } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

const TEAMS = [
	{ teamCode: "operativo", nameEs: "Operativo" },
	{
		teamCode: "administrativo_conjunto",
		nameEs: "Administrativo del conjunto",
	},
] as const;

// Role catalog from spec M52 (equipo operativo + equipo administrativo del conjunto).
const ROLES: { roleCode: string; teamCode: string; nameEs: string }[] = [
	{ roleCode: "portero", teamCode: "operativo", nameEs: "Portería" },
	{ roleCode: "aseadora", teamCode: "operativo", nameEs: "Aseo" },
	{ roleCode: "mantenimiento", teamCode: "operativo", nameEs: "Mantenimiento" },
	{ roleCode: "jardinero", teamCode: "operativo", nameEs: "Jardinería" },
	{ roleCode: "piscinero", teamCode: "operativo", nameEs: "Piscina" },
	{
		roleCode: "jefe_mantenimiento",
		teamCode: "operativo",
		nameEs: "Jefe de mantenimiento",
	},
	{ roleCode: "otro_operativo", teamCode: "operativo", nameEs: "Otros" },
	{
		roleCode: "atencion_residente",
		teamCode: "administrativo_conjunto",
		nameEs: "Atención al residente",
	},
	{
		roleCode: "recepcion",
		teamCode: "administrativo_conjunto",
		nameEs: "Recepción y secretaría operativa",
	},
	{
		roleCode: "contabilidad_apoyo",
		teamCode: "administrativo_conjunto",
		nameEs: "Contabilidad de apoyo",
	},
	{
		roleCode: "cartera_apoyo",
		teamCode: "administrativo_conjunto",
		nameEs: "Cartera de apoyo",
	},
	{
		roleCode: "compras_apoyo",
		teamCode: "administrativo_conjunto",
		nameEs: "Compras de apoyo",
	},
];

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const teamId = (co: number, i: number) => stableUuid("dd000001", co * 100 + i);
const roleId = (co: number, i: number) => stableUuid("ee000001", co * 100 + i);

export async function seedWorkforce(): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		await ownerTx(copropertyId, async (tx) => {
			// Teams first: the role catalog references them by (coproperty_id, team_code).
			await tx
				.insert(staffTeams)
				.values(
					TEAMS.map((team, i) => ({
						id: teamId(c, i),
						copropertyId,
						teamCode: team.teamCode,
						nameEs: team.nameEs,
					})),
				)
				.onConflictDoNothing();
			await tx
				.insert(staffRoleCatalog)
				.values(
					ROLES.map((role, i) => ({
						id: roleId(c, i),
						copropertyId,
						roleCode: role.roleCode,
						teamCode: role.teamCode,
						nameEs: role.nameEs,
					})),
				)
				.onConflictDoNothing();
		});
	}
}
