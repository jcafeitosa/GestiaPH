// Memberships: one row per demo user and coproperty (one role per user per tenant, as in the demo matrix). Idempotent.

import { ownerTx } from "../../../tenant/owner-write.ts";
import { and, eq } from "drizzle-orm";
import { copropertyManagements, memberships } from "../../schema.ts";
import { CO_A, CO_D, MC_A } from "../context.ts";
import { type DemoUsers } from "./users.ts";
import { DEMO_MEMBERSHIPS } from "../roster.ts";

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
	// A membership may name a management company only while its link is ACTIVE (migration 0085), and that check also
	// runs on ON CONFLICT DO NOTHING. So the demo link is ACTIVE while the rows are written, on every run.
	await setDemoLinkStatus("ACTIVE");
	for (const row of rows) {
		await ownerTx(row.copropertyId, (tx) =>
			tx.insert(memberships).values(row).onConflictDoNothing(),
		);
	}
	// Demo of a non-ACTIVE link (#598): GET /v1/session/memberships reports SUSPENDED for this membership.
	await setDemoLinkStatus("SUSPENDED");
}

/** Status of the demo link CO_D <-> MC_A, the one that lets the #598 status show a non-ACTIVE value. Idempotent. */
async function setDemoLinkStatus(status: "ACTIVE" | "SUSPENDED"): Promise<void> {
	await ownerTx(CO_D, (tx) =>
		tx
			.update(copropertyManagements)
			.set({ status })
			.where(
				and(
					eq(copropertyManagements.copropertyId, CO_D),
					eq(copropertyManagements.managementCompanyId, MC_A),
				),
			),
	);
}
