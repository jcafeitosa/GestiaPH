// M39 attendance demo seed: one staff member per demo coproperty with an entry/exit pair in
// time_entries (migration 0106), plus the turno/puesto/politica/excepcion and overtime pre-approval
// rows (#551/#552/#553, migration 0126), so every attendance endpoint has data on a fresh demo.
// Data in español (Colombia). Idempotent: stable ids, onConflictDoNothing; a rerun inserts nothing.
// The tables are tenant tables (RLS rule C); the seed writes through ownerTx, whose owner inherits
// gestiaph_app membership, so the TO gestiaph_app policies apply.
import { ownerTx } from "../../../tenant/owner-write.ts";
import {
	attendanceExceptions,
	attendancePolicies,
	attendancePosts,
	attendanceShifts,
	overtimePreApprovals,
	staffMembers,
	timeEntries,
} from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
const NAMES = ["Carlos Andrés Rojas", "María Fernanda Torres", "Jorge Eliécer Mora"] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const staffId = (co: number) => stableUuid("aa000514", co);
const entryId = (co: number, i: number) => stableUuid("bb000514", co * 10 + i);
const policyId = (co: number) => stableUuid("cc000514", co);
const postId = (co: number, i: number) => stableUuid("dd000514", co * 10 + i);
const shiftId = (co: number, i: number) => stableUuid("ee000514", co * 10 + i);
const exceptionId = (co: number, i: number) => stableUuid("ff000514", co * 10 + i);
const overtimeId = (co: number, i: number) => stableUuid("ab000514", co * 10 + i);

type SeedActors = { staffA: string; adminA: string; porteriaA: string };

export async function seedAttendance(actors: SeedActors): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		const staffUserId = c === 0 ? actors.staffA : null;
		const adminUserId = c === 0 ? actors.adminA : actors.staffA;
		const secondUserId = c === 0 ? actors.porteriaA : actors.adminA;
		await ownerTx(copropertyId, async (tx) => {
			await tx
				.insert(staffMembers)
				.values({
					id: staffId(c),
					copropertyId,
					userId: staffUserId,
					countryCode: "CO",
					fullName: NAMES[c] ?? NAMES[0],
				})
				.onConflictDoUpdate({
					target: staffMembers.id,
					set: { userId: staffUserId },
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
			await tx
				.insert(attendancePolicies)
				.values({
					id: policyId(c),
					copropertyId,
					rulePackId: "co-labor-2026-01",
					geoEnabled: false,
					biometricEnabled: false,
					earlyToleranceMinutes: 15,
					lateToleranceMinutes: 10,
					updatedBy: adminUserId,
				})
				.onConflictDoNothing();
			await tx
				.insert(attendancePosts)
				.values([
					{ id: postId(c, 0), copropertyId, code: "POR-01", name: "Portería principal", active: true },
					{ id: postId(c, 1), copropertyId, code: "ASEO-01", name: "Aseo general", active: true },
				])
				.onConflictDoNothing();
			await tx
				.insert(attendanceShifts)
				.values([
					{
						id: shiftId(c, 0),
						copropertyId,
						postId: postId(c, 0),
						staffMemberId: staffId(c),
						startsAt: new Date("2026-12-11T11:00:00.000Z"),
						endsAt: new Date("2026-12-11T22:00:00.000Z"),
						status: "published",
					},
					{
						id: shiftId(c, 1),
						copropertyId,
						postId: postId(c, 1),
						staffMemberId: staffId(c),
						startsAt: new Date("2026-12-12T22:00:00.000Z"),
						endsAt: new Date("2026-12-13T11:00:00.000Z"),
						status: "draft",
					},
				])
				.onConflictDoNothing();
			await tx
				.insert(attendanceExceptions)
				.values([
					{
						id: exceptionId(c, 0),
						copropertyId,
						staffMemberId: staffId(c),
						timeEntryId: null,
						type: "late",
						status: "requested",
						requestedBy: adminUserId,
						approvedBy: null,
					},
					{
						id: exceptionId(c, 1),
						copropertyId,
						staffMemberId: staffId(c),
						timeEntryId: entryId(c, 1),
						type: "missing_punch",
						status: "approved",
						requestedBy: secondUserId,
						approvedBy: adminUserId,
					},
				])
				.onConflictDoNothing();
			await tx
				.insert(overtimePreApprovals)
				.values([
					{
						id: overtimeId(c, 0),
						copropertyId,
						staffMemberId: staffId(c),
						requestedBy: adminUserId,
						requestedByRoles: ["admin_ph"],
						approvedBy: null,
						date: "2026-12-11",
						minutesRequested: 120,
						status: "pending",
					},
					{
						id: overtimeId(c, 1),
						copropertyId,
						staffMemberId: staffId(c),
						requestedBy: staffUserId ?? secondUserId,
						requestedByRoles: ["staff"],
						approvedBy: adminUserId,
						date: "2026-12-10",
						minutesRequested: 60,
						status: "approved",
					},
				])
				.onConflictDoNothing();
		});
	}
}
