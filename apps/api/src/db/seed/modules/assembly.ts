// M10 asambleas demo seed: one scheduled ordinary assembly with one agenda item per demo coproperty, so the
// module has data on a fresh demo. Attendance and votes are never seeded (vote is personal data; M10 D-5 only
// publishes aggregates). Idempotent: stable ids, onConflictDoNothing.
import { ownerTx } from "../../../tenant/owner-write.ts";
import { assembly, assemblyItem } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
const TITLES = [
	"Aprobación del presupuesto 2027",
	"Aprobación del presupuesto 2027",
	"Aprobación del presupuesto 2027",
] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const assemblyId = (co: number) => stableUuid("ee000010", co);
const itemId = (co: number) => stableUuid("ef000010", co);

export async function seedAssembly(): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		await ownerTx(copropertyId, async (tx) => {
			await tx
				.insert(assembly)
				.values({
					id: assemblyId(c),
					copropertyId,
					type: "ordinaria",
					modality: "presencial",
					status: "scheduled",
					// Future dates so the demo assembly is always scheduled when the seed runs in the pilot.
					scheduledAt: new Date("2027-03-15T15:00:00.000Z"),
					convenedAt: new Date("2027-02-20T15:00:00.000Z"),
					createdByUserId: "seed-demo",
				})
				.onConflictDoNothing();
			await tx
				.insert(assemblyItem)
				.values({
					id: itemId(c),
					copropertyId,
					assemblyId: assemblyId(c),
					position: 1,
					title: TITLES[c] ?? TITLES[0],
					voteType: "simple",
					status: "pending",
				})
				.onConflictDoNothing();
		});
	}
}
