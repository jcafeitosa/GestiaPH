import { and, eq, inArray, isNull } from "drizzle-orm";
import {
	appendEvents,
	currentStreamVersion,
	type NewEvent,
} from "../../../events/event-store.ts";
import { buildRoomName } from "../../../livekit/rooms.ts";
import { ownerTx } from "../../../tenant/owner-write.ts";
import { eventStore, persons, spaceNodes, unitMemberships, units } from "../../schema.ts";
import type { DemoUsers } from "./users.ts";

const SEED_ACTOR = "system:demo-seed";
const CALLS = [
	{
		unitCode: "101",
		member: "copropietarioA",
		startedAt: Date.parse("2026-12-10T08:15:00-05:00") / 1000,
		duration: 42,
		outcome: "Contestada",
		description: "Portería avisó al residente que tenía una visita.",
	},
	{
		unitCode: "102",
		member: "residenteA",
		startedAt: Date.parse("2026-12-10T09:10:00-05:00") / 1000,
		duration: 25,
		outcome: "Sin respuesta",
		description: "Portería llamó para avisar que había llegado un paquete.",
	},
] as const;

type CallUsers = Pick<DemoUsers, (typeof CALLS)[number]["member"]>;
type CallTarget = {
	unitId: string;
	unitCode: string;
	countryCode: string;
	memberUserId: string | null;
};

export function buildDemoIntercomCalls(
	copropertyId: string,
	users: CallUsers,
	targets: readonly CallTarget[],
) {
	return CALLS.map((call) => {
		const unit = targets.find(
			(target) => target.unitCode === call.unitCode && target.memberUserId === users[call.member],
		);
		if (!unit) throw new Error(`Intercom demo unit ${call.unitCode} is missing its seeded floor or member`);

		const room = buildRoomName({ copropertyId, kind: "intercom", resourceId: unit.unitId });
		const payload = {
			room,
			kind: "intercom",
			resource_id: unit.unitId,
			livekit_event_id: null,
			participant_identity: null,
		};
		// There is one demo call per unit; use the stable unit UUID as the call's correlation ID.
		const envelope = { actorUserId: SEED_ACTOR, correlationId: unit.unitId };
		return {
			countryCode: unit.countryCode,
			streamId: `call_room:${room}`,
			correlationId: unit.unitId,
			events: [
				{
					...envelope,
					type: "call.room.room_started.v1",
					payload: { ...payload, created_at: call.startedAt },
				},
				{
					...envelope,
					type: "call.room.room_finished.v1",
					payload: {
						...payload,
						created_at: call.startedAt + call.duration,
						outcome: call.outcome,
						description: call.description,
					},
				},
			] satisfies [NewEvent, NewEvent],
		};
	});
}

export async function seedIntercom(copropertyId: string, users: CallUsers): Promise<void> {
	await ownerTx(copropertyId, async (tx) => {
		// Join the output of spatial and residents before appending any event.
		const targets = await tx
			.select({
				unitId: units.id,
				unitCode: units.unitCode,
				countryCode: units.countryCode,
				memberUserId: persons.userId,
			})
			.from(units)
			.innerJoin(spaceNodes, and(eq(spaceNodes.id, units.nodeId), eq(spaceNodes.copropertyId, units.copropertyId)))
			.innerJoin(unitMemberships, and(eq(unitMemberships.unitId, units.id), eq(unitMemberships.copropertyId, units.copropertyId)))
			.innerJoin(persons, and(eq(persons.id, unitMemberships.personId), eq(persons.copropertyId, units.copropertyId)))
			.where(and(
				eq(units.copropertyId, copropertyId),
				eq(spaceNodes.kind, "piso"),
				isNull(unitMemberships.validTo),
				inArray(units.unitCode, CALLS.map(({ unitCode }) => unitCode)),
			));

		for (const { streamId, correlationId, countryCode, events } of buildDemoIntercomCalls(copropertyId, users, targets)) {
			const [seeded] = await tx.select({ id: eventStore.eventId }).from(eventStore)
				.where(and(
					eq(eventStore.copropertyId, copropertyId),
					eq(eventStore.streamId, streamId),
					eq(eventStore.actorUserId, SEED_ACTOR),
					eq(eventStore.correlationId, correlationId),
				)).limit(1);
			if (seeded) continue;
			const expectedVersion = await currentStreamVersion(tx, copropertyId, streamId);
			await appendEvents(tx, { copropertyId, countryCode, streamId, expectedVersion, events });
		}
	});
}
