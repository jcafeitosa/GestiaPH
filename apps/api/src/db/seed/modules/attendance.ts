// M39 attendance demo seed: one staff member per demo coproperty with an entry/exit pair in
// time_entries (migration 0106), so the time-entries endpoints have data on a fresh demo.
// Data in español (Colombia). Idempotent: stable ids, onConflictDoNothing; a rerun inserts nothing.
// time_entries is append-only for gestiaph_app (SELECT, INSERT); the seed writes through ownerTx,
// whose owner inherits gestiaph_app membership, so the TO gestiaph_app policy (rule C) applies.
import { ownerTx } from "../../../tenant/owner-write.ts";
import { staffMembers, timeEntries } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
const NAMES = ["Carlos Andrés Rojas", "María Fernanda Torres", "Jorge Eliécer Mora"] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const staffId = (co: number) => stableUuid("aa000514", co);
const entryId = (co: number, i: number) => stableUuid("bb000514", co * 10 + i);

export async function seedAttendance(staffUserId: string): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		await ownerTx(copropertyId, async (tx) => {
			await tx
				.insert(staffMembers)
				.values({
					id: staffId(c),
					copropertyId,
					userId: c === 0 ? staffUserId : null,
					countryCode: "CO",
					fullName: NAMES[c] ?? NAMES[0],
				})
				.onConflictDoUpdate({
					target: staffMembers.id,
					set: { userId: c === 0 ? staffUserId : null },
				});
			await tx
				.insert(timeEntries)
				.values([
					{
						id: entryId(c, 0),
						copropertyId,
						staffMemberId: staffId(c),
						kind: "entry",
						source: "app",
						countryCode: "CO",
						// 06:00 and 17:00 America/Bogota (UTC-5).
						occurredAt: new Date("2026-12-11T11:00:00.000Z"),
					},
					{
						id: entryId(c, 1),
						copropertyId,
						staffMemberId: staffId(c),
						kind: "exit",
						source: "app",
						countryCode: "CO",
						occurredAt: new Date("2026-12-11T22:00:00.000Z"),
					},
				])
				.onConflictDoNothing();
		});
	}
}
