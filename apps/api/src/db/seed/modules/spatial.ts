// Space tree for each demo coproperty: one torre and one piso per floor, and every unit placed under its floor.
// Idempotent: node ids come from the coproperty index and the floor, and the unit update sets the same node on a rerun.

import { and, eq, isNull } from "drizzle-orm";
import { ownerTx } from "../../../tenant/owner-write.ts";
import { spaceNodes, units } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
const FLOORS = [1, 2, 3] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const torreId = (c: number) => stableUuid("dd000001", c);
const pisoId = (c: number, floor: number) =>
	stableUuid("dd000002", c * 10 + floor);

export async function seedSpatial(): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		const torre = {
			id: torreId(c),
			copropertyId,
			parentId: null,
			kind: "torre",
			code: "T1",
			name: "Torre 1",
			depth: 1,
			sort: 0,
		};
		const pisos = FLOORS.map((floor, i) => ({
			id: pisoId(c, floor),
			copropertyId,
			parentId: torre.id,
			kind: "piso",
			code: `P${floor}`,
			name: `Piso ${floor}`,
			depth: 2,
			sort: i,
		}));
		await ownerTx(copropertyId, async (tx) => {
			await tx.insert(spaceNodes).values(torre).onConflictDoNothing();
			await tx.insert(spaceNodes).values(pisos).onConflictDoNothing();
			for (const floor of FLOORS) {
				// Only units still outside the tree: a rerun, or a unit placed by hand, keeps its node.
				await tx
					.update(units)
					.set({ nodeId: pisoId(c, floor) })
					.where(
						and(
							eq(units.copropertyId, copropertyId),
							eq(units.floor, floor),
							isNull(units.nodeId),
						),
					);
			}
		});
	}
}
