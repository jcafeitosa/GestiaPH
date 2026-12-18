// M4 parcel demo rows in the demo tenant (the demo logins' coproperty A): one received parcel linked to a unit, one notified,
// one delivered with OTP proof, and one without an identified unit (RN-6). Synthetic and idempotent: stable ids
// and fixed client_event_id values make a rerun a no-op. Runs after the operations fixtures, which seed the units.
import { and, eq, inArray } from "drizzle-orm";
import { ownerTx } from "../../../tenant/owner-write.ts";
import { DEV_USER_ALPHA } from "../../../tenant/dev-store.ts";
import { FIXTURE_COPROPERTY_ID } from "../roster.ts";
import { parcel, parcelEvent, units } from "../../schema.ts";

/** Synthetic demo OTP hash: no real one-time code exists for this row (seed data only, never a credential). */
const DEMO_OTP_HASH = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const RECEIVED_AT = new Date("2026-12-08T14:20:00.000Z");
const NOTIFIED_AT = new Date("2026-12-08T15:05:00.000Z");
const DELIVERED_AT = new Date("2026-12-09T10:30:00.000Z");
const OTP_EXPIRES_AT = new Date("2026-12-11T15:05:00.000Z");

const DEMO_PARCELS = [
	{
		id: "pkg-demo-001",
		recipientUnit: "OPS-1204",
		carrier: "Mensajeros Urbanos",
		tracking: "MU-20261208-014",
		status: "received",
		receivedAt: RECEIVED_AT,
	},
	{
		id: "pkg-demo-002",
		recipientUnit: "OPS-1501",
		carrier: "Andina Logística",
		tracking: "AL-9988776655",
		status: "notified",
		receivedAt: RECEIVED_AT,
		notifiedAt: NOTIFIED_AT,
		otpHash: DEMO_OTP_HASH,
		otpExpiresAt: OTP_EXPIRES_AT,
	},
	{
		id: "pkg-demo-003",
		recipientUnit: "OPS-2001",
		carrier: "Transportes del Valle",
		tracking: "TV-20261207-221",
		status: "delivered",
		receivedAt: new Date("2026-12-07T09:15:00.000Z"),
		notifiedAt: new Date("2026-12-07T11:40:00.000Z"),
		deliveredAt: DELIVERED_AT,
		deliveredToPerson: "María Fernanda Rojas",
		deliveryProofMethod: "otp",
		otpHash: DEMO_OTP_HASH,
		otpExpiresAt: new Date("2026-12-10T11:40:00.000Z"),
	},
	{
		id: "pkg-demo-004",
		recipientUnit: "903",
		unitId: null,
		carrier: "Rapipaq Colombia",
		tracking: "RPQ-557120",
		status: "received",
		receivedAt: new Date("2026-12-09T08:45:00.000Z"),
	},
] as const;

/** Append-only custody history for the demo parcels; fixed client_event_id keeps a rerun a no-op. */
const DEMO_EVENTS: Array<{
	parcelId: string;
	fromStatus: string | null;
	toStatus: string;
	clientEventId: string;
	occurredAt: Date;
}> = [
	{ parcelId: "pkg-demo-001", fromStatus: null, toStatus: "received", clientEventId: "f0000000-0000-4000-8000-000000000101", occurredAt: RECEIVED_AT },
	{ parcelId: "pkg-demo-002", fromStatus: null, toStatus: "received", clientEventId: "f0000000-0000-4000-8000-000000000102", occurredAt: RECEIVED_AT },
	{ parcelId: "pkg-demo-002", fromStatus: "received", toStatus: "notified", clientEventId: "f0000000-0000-4000-8000-000000000103", occurredAt: NOTIFIED_AT },
	{ parcelId: "pkg-demo-003", fromStatus: null, toStatus: "received", clientEventId: "f0000000-0000-4000-8000-000000000104", occurredAt: new Date("2026-12-07T09:15:00.000Z") },
	{ parcelId: "pkg-demo-003", fromStatus: "received", toStatus: "notified", clientEventId: "f0000000-0000-4000-8000-000000000105", occurredAt: new Date("2026-12-07T11:40:00.000Z") },
	{ parcelId: "pkg-demo-003", fromStatus: "notified", toStatus: "delivered", clientEventId: "f0000000-0000-4000-8000-000000000106", occurredAt: DELIVERED_AT },
	{ parcelId: "pkg-demo-004", fromStatus: null, toStatus: "received", clientEventId: "f0000000-0000-4000-8000-000000000107", occurredAt: new Date("2026-12-09T08:45:00.000Z") },
];

export async function seedParcel(): Promise<void> {
	await ownerTx(FIXTURE_COPROPERTY_ID, async (tx) => {
		// The operations fixtures step (seed/index.ts) ran first and seeded the units; resolve their ids by code
		// here instead of importing the fixture store, which the request-path boundary keeps to tests and that step.
		const unitRows = await tx
			.select({ id: units.id, unitCode: units.unitCode })
			.from(units)
			.where(
				and(
					eq(units.copropertyId, FIXTURE_COPROPERTY_ID),
					inArray(
						units.unitCode,
						DEMO_PARCELS.map((r) => r.recipientUnit),
					),
				),
			);
		const unitIdByCode = new Map(unitRows.map((r) => [r.unitCode, r.id]));
		await tx
			.insert(parcel)
			.values(
				DEMO_PARCELS.map((row) => ({
					...row,
					unitId: unitIdByCode.get(row.recipientUnit) ?? null,
					copropertyId: FIXTURE_COPROPERTY_ID,
				})),
			)
			.onConflictDoNothing();
		await tx
			.insert(parcelEvent)
			.values(
				DEMO_EVENTS.map((row) => ({
					copropertyId: FIXTURE_COPROPERTY_ID,
					parcelId: row.parcelId,
					fromStatus: row.fromStatus,
					toStatus: row.toStatus,
					actorUserId: DEV_USER_ALPHA,
					occurredAt: row.occurredAt,
					clientEventId: row.clientEventId,
					reason: null,
				})),
			)
			.onConflictDoNothing({ target: [parcelEvent.copropertyId, parcelEvent.clientEventId] });
	});
}
