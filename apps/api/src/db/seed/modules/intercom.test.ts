import { describe, expect, test } from "bun:test";
import { parseRoomName } from "../../../livekit/rooms.ts";
import { buildDemoIntercomCalls } from "./intercom.ts";

const copropertyId = "22222222-2222-4222-8222-222222222222";
const users = { copropietarioA: "owner-user", residenteA: "resident-user" };
const targets = [
	{
		unitId: "aa000001-0000-4000-8000-000000000000",
		unitCode: "101",
		countryCode: "CO",
		memberUserId: users.copropietarioA,
	},
	{
		unitId: "aa000001-0000-4000-8000-000000000001",
		unitCode: "102",
		countryCode: "CO",
		memberUserId: users.residenteA,
	},
] as const;

describe("demo intercom calls", () => {
	test("records completed and unanswered calls under the canonical rooms of the seeded units", () => {
		const calls = buildDemoIntercomCalls(copropertyId, users, targets);
		expect(
			calls.map(({ streamId }) => parseRoomName(streamId.slice("call_room:".length))),
		).toEqual(targets.map(({ unitId }) => ({ copropertyId, kind: "intercom", resourceId: unitId })));
		expect(calls.map(({ events }) => events.map(({ type }) => type))).toEqual([
			["call.room.room_started.v1", "call.room.room_finished.v1"],
			["call.room.room_started.v1", "call.room.room_finished.v1"],
		]);
		expect(calls.map(({ events: [, ended] }) => ended.payload.outcome)).toEqual([
			"Contestada",
			"Sin respuesta",
		]);
		expect(
			calls.map(({ events: [start, end] }) => end.payload.created_at - start.payload.created_at),
		).toEqual([42, 25]);
		expect(calls.map(({ events }) => events.map(({ correlationId }) => correlationId))).toEqual(
			targets.map(({ unitId }) => [unitId, unitId]),
		);
	});

	test("rejects an absent unit and a unit with only the other demo user's membership", () => {
		const [owner, resident] = targets;
		expect(() => buildDemoIntercomCalls(copropertyId, users, [owner])).toThrow("102");
		expect(() =>
			buildDemoIntercomCalls(copropertyId, users, [
				owner,
				{ ...resident, memberUserId: users.copropietarioA },
			]),
		).toThrow("102");
	});
});
