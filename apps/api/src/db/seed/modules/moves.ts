// Mudanzas (M18) for each demo coproperty: one policy and two solicitudes per coproperty. Data in español (Colombia).
// Idempotent: policy rows are keyed by coproperty and solicitud rows have fixed ids and client event ids.
// No plate, token or HMAC is seeded: vehicle_plate_hash and token_hash stay NULL, so MOVE_PLATE_HMAC_KEY is not needed.

import { withTenantContext } from "../../../tenant/rls.ts";
import { movePolicy, moveRequest } from "../../schema.ts";
import { CO_A, CO_B, CO_C, MC_A, MC_B } from "../context.ts";
import { unitId } from "./residents.ts";
import type { DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
// Administradora de cada conjunto, según seed/modules/users.ts (DEMO_MEMBERSHIPS).
const MANAGEMENT = [MC_A, MC_A, MC_B] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const moveId = (co: number, n: number) => stableUuid("dd000001", co * 100 + n);

/** Demo window in Bogotá (UTC-5): 09:00 to 13:00 local time, on a fixed future date so reruns stay identical. */
const WINDOW_START = new Date("2027-01-15T14:00:00Z");
const WINDOW_END = new Date("2027-01-15T18:00:00Z");

export async function seedMoves(users: DemoUsers): Promise<void> {
	for (const [co, copropertyId] of COPROPERTIES.entries()) {
		const requester =
			co === 0
				? users.copropietarioA
				: co === 1
					? users.copropietarioB
					: users.copropietarioC;

		// Tenant scope of the demo requester (rol de aplicación gestiaph_app, WITH CHECK por coproperty), not the owner.
		await withTenantContext({ userId: requester, copropertyId, managementCompanyId: MANAGEMENT[co] as string }, async (tx) => {
			await tx
				.insert(movePolicy)
				.values({
					copropertyId,
					countryCode: "CO",
					maxMovesPerDay: 4,
					allowedStartMinute: 8 * 60,
					allowedEndMinute: 18 * 60,
					blackoutDates: [],
					leadTimeDays: 2,
				})
				.onConflictDoNothing();

			await tx
				.insert(moveRequest)
				.values({
					id: moveId(co, 1),
					copropertyId,
					countryCode: "CO",
					unitId: unitId(co, 0),
					direction: "in",
					status: "requested",
					windowStart: WINDOW_START,
					windowEnd: WINDOW_END,
					companyName: "Mudanzas Andinas S.A.S.",
					requestedBy: requester,
					clientEventId: `seed-m18-${co}-1`,
				})
				.onConflictDoNothing();

			if (co === 0) {
				await tx
					.insert(moveRequest)
					.values({
						id: moveId(co, 2),
						copropertyId,
						countryCode: "CO",
						unitId: unitId(co, 1),
						direction: "out",
						status: "rejected",
						windowStart: WINDOW_START,
						windowEnd: WINDOW_END,
						companyName: "Traslados Medellín Ltda.",
						requestedBy: users.copropietarioA,
						decidedBy: users.staffA,
						decidedAt: new Date("2026-12-10T15:00:00Z"),
						decisionReason:
							"Ventana fuera del horario permitido por la administración",
						clientEventId: `seed-m18-${co}-2`,
					})
					.onConflictDoNothing();
			}
		});
	}
}
