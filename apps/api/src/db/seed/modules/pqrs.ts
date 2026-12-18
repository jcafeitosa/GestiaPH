// One resident-facing PQRS demo case in the demo tenant (the demo logins' coproperty A). Synthetic and idempotent.
import { ownerTx } from "../../../tenant/owner-write.ts";
import { FIXTURE_COPROPERTY_ID } from "../roster.ts";
import { pqrs } from "../../schema.ts";

export async function seedPqrs(): Promise<void> {
	await ownerTx(FIXTURE_COPROPERTY_ID, async (tx) => {
		await tx
			.insert(pqrs)
			.values({
				id: "pqrs-demo-001",
				copropertyId: FIXTURE_COPROPERTY_ID,
				radicadoNumber: 12,
				subject: "Solicitud de copia del reglamento de propiedad horizontal",
				typeCode: "PQRS-PET",
				routedTo: "M5",
				status: "open",
				receivedAt: new Date(),
				responseDaysBusiness: 15,
			})
			.onConflictDoNothing();
	});
}
