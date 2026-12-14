// M3 porteria demo seed (migration 0124). Per demo coproperty: one pre-authorized visit
// (planned) and one walk-in (checked_in) with its visitor_log row and append-only events.
// Synthetic es-CO names, stable ids, idempotent. Demo rows carry no document number:
// document_number_enc stays null and no credential or secret is seeded.
import { ownerTx } from "../../../tenant/owner-write.ts";
import { visitEvents, visitorLog, visits } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";
import type { DemoUserKey, DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
const HOST: DemoUserKey[] = ["copropietarioA", "copropietarioB", "copropietarioC"];
const PORTERIA: DemoUserKey[] = ["porteriaA", "porteriaA", "adminC"];

const unitId = (co: number, i: number) =>
	`aa000001-0000-4000-8000-${String(co * 100 + i).padStart(12, "0")}`;

function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const PRE_AUTH_VISITOR = "María Fernanda Rojas";
const WALK_IN_VISITOR = "Carlos Andrés Peña";

export async function seedVisitor(users: DemoUsers): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		const plannedId = stableUuid("13100001", c * 100 + 1);
		const walkInId = stableUuid("13100001", c * 100 + 2);
		const walkInLogId = `demo-visita-${c + 1}-001`;
		await ownerTx(copropertyId, async (tx) => {
			await tx
				.insert(visits)
				.values([
					{
						id: plannedId,
						copropertyId,
						countryCode: "CO",
						unitId: unitId(c, 0),
						hostUserId: users[HOST[c] ?? "copropietarioA"],
						visitorName: PRE_AUTH_VISITOR,
						kind: "pre_registered",
						status: "planned",
						validFrom: new Date("2026-12-15T14:00:00.000Z"),
						validTo: new Date("2026-12-15T18:00:00.000Z"),
					},
					{
						id: walkInId,
						copropertyId,
						countryCode: "CO",
						unitId: unitId(c, 1),
						hostUserId: null,
						visitorName: WALK_IN_VISITOR,
						kind: "walk_in",
						status: "checked_in",
						validFrom: new Date("2026-12-14T15:00:00.000Z"),
						validTo: new Date("2026-12-14T23:59:00.000Z"),
						checkedInAt: new Date("2026-12-14T15:05:00.000Z"),
					},
				])
				.onConflictDoNothing();
			await tx
				.insert(visitorLog)
				.values({
					id: walkInLogId,
					copropertyId,
					visitorName: WALK_IN_VISITOR,
					checkedInAt: new Date("2026-12-14T15:05:00.000Z"),
					unitId: unitId(c, 1),
					destination: "Visita familiar",
				})
				.onConflictDoNothing();
			await tx
				.insert(visitEvents)
				.values([
					{
						id: stableUuid("13100002", c * 100 + 1),
						copropertyId,
						countryCode: "CO",
						visitId: plannedId,
						type: "created",
						actorUserId: users[HOST[c] ?? "copropietarioA"],
						occurredAt: new Date("2026-12-14T10:00:00.000Z"),
					},
					{
						id: stableUuid("13100002", c * 100 + 2),
						copropertyId,
						countryCode: "CO",
						visitId: walkInId,
						type: "created",
						actorUserId: users[PORTERIA[c] ?? "porteriaA"],
						occurredAt: new Date("2026-12-14T15:05:00.000Z"),
					},
					{
						id: stableUuid("13100002", c * 100 + 3),
						copropertyId,
						countryCode: "CO",
						visitId: walkInId,
						type: "checked_in",
						actorUserId: users[PORTERIA[c] ?? "porteriaA"],
						occurredAt: new Date("2026-12-14T15:05:00.000Z"),
					},
				])
				.onConflictDoNothing();
		});
	}
}
