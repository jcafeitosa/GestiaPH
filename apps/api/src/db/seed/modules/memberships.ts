// Memberships: one row per demo user and coproperty (one role per user per tenant, as in the demo matrix). Idempotent.

import { ownerTx } from "../../../tenant/owner-write.ts";
import { memberships } from "../../schema.ts";
import { CO_A, MC_A } from "../context.ts";
import { DEMO_MEMBERSHIPS, type DemoUsers } from "./users.ts";

export async function seedMemberships(ids: DemoUsers): Promise<void> {
	const rows = DEMO_MEMBERSHIPS.map((m) => ({
		userId: ids[m.key],
		copropertyId: m.copropertyId,
		managementCompanyId: m.managementCompanyId,
		roles: m.roles,
	}));
	// Platform owner: admin_ph in copropiedad A, so the super usuario can open the admin dashboard of a demo tenant.
	if (ids.owner)
		rows.push({
			userId: ids.owner,
			copropertyId: CO_A,
			managementCompanyId: MC_A,
			roles: ["admin_ph"],
		});

	// Each membership is written inside its own coproperty scope (memberships is forced under RLS, migration 0020).
	for (const row of rows) {
		await ownerTx(row.copropertyId, (tx) =>
			tx.insert(memberships).values(row).onConflictDoNothing(),
		);
	}
}
