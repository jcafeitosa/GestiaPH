// M52 workforce catalog for each demo coproperty: the two staff teams and their role catalog
// (spec M52: operativo + administrativo_conjunto), from the shared catalog constant the production
// provisioning and backfill also use. Data in español (Colombia). Idempotent: ids are derived from
// the coproperty index and the slot, so a second run hits the same rows.
import { WORKFORCE_ROLES, WORKFORCE_TEAMS } from "../../../modules/workforce/catalog.ts";
import { ownerTx } from "../../../tenant/owner-write.ts";
import { staffRoleCatalog, staffTeams } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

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
					WORKFORCE_TEAMS.map((team, i) => ({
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
					WORKFORCE_ROLES.map((role, i) => ({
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
