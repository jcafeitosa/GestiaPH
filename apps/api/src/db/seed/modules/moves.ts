// Move policy and one approved move request (M18 mudanzas) for each demo coproperty. Data in español (Colombia).
// Idempotent: fixed ids and client_event_id make a second run change nothing. Policy values are demo settings set
// by the administration, not legal defaults (C-3). The clear vehicle plate is never stored (only its HMAC, absent
// here). Runs after residents, whose units the request references.

import { ownerTx } from "../../../tenant/owner-write.ts";
import { movePolicy, moveRequest } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";
import type { DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

// Same stable ids as seed/modules/residents.ts (six units per coproperty).
const unitId = (co: number, i: number) => stableUuid("aa000001", co * 100 + i);
const requestId = (co: number) => stableUuid("cc000001", co * 100 + 1);

export async function seedMoves(users: DemoUsers): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(movePolicy)
				.values({
					copropertyId,
					countryCode: "CO",
					maxMovesPerDay: 4,
					allowedStartMinute: 480,
					allowedEndMinute: 1020,
					blackoutDates: ["2026-12-25", "2027-01-01"],
					leadTimeDays: 3,
					updatedBy: users.adminA,
				})
				.onConflictDoNothing(),
		);
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(moveRequest)
				.values({
					id: requestId(c),
					copropertyId,
					countryCode: "CO",
					unitId: unitId(c, 1),
					direction: "in",
					status: "approved",
					windowStart: new Date("2027-01-16T14:00:00.000Z"),
					windowEnd: new Date("2027-01-16T18:00:00.000Z"),
					companyName: "Mudanzas Demo del Valle S.A.S.",
					requestedBy: users.adminA,
					decidedBy: users.adminA,
					decidedAt: new Date("2026-12-12T15:00:00.000Z"),
					clientEventId: `seed-move-${c}-1`,
				})
				.onConflictDoNothing(),
		);
	}
}
