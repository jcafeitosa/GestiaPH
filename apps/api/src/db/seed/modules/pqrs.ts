// One resident-facing PQRS demo case in the legacy development coproperty. Synthetic and idempotent.
import { ownerTx } from "../../../tenant/owner-write.ts";
import { DEV_COPROPERTY_A } from "../../../tenant/dev-store.ts";
import { pqrs } from "../../schema.ts";

export async function seedPqrs(): Promise<void> {
	await ownerTx(DEV_COPROPERTY_A, async (tx) => {
		await tx
			.insert(pqrs)
			.values({
				id: "pqrs-demo-001",
				copropertyId: DEV_COPROPERTY_A,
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
