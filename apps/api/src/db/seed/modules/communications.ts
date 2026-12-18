// M6 comunicaciones demo seed: one published announcement in coproperty A with its notification
// request and per-channel delivery attempts (in-app delivered, push sent, email queued), plus the
// resident's push preference. Data in español (Colombia).
// Idempotent: stable ids and onConflictDoNothing, so a rerun inserts nothing.
// Writes through ownerTx, whose owner inherits gestiaph_app membership, so the TO gestiaph_app
// policy (rule C) applies.
import { and, eq, sql } from "drizzle-orm";
import { ownerTx } from "../../../tenant/owner-write.ts";
import { announcement, contactPreference, deliveryAttempt, notificationRequest, persons } from "../../schema.ts";
import { CO_A } from "../context.ts";
import type { DemoUsers } from "./users.ts";

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const ANNOUNCEMENT_ID = stableUuid("ee000006", 1);
const REQUEST_ID = stableUuid("ef000006", 1);
const SOURCE_EVENT_ID = stableUuid("f1000006", 1);
const PREFERENCE_ID = stableUuid("f0000006", 1);
const PUBLISHED_AT = new Date("2026-12-01T14:00:00.000Z");

export async function seedCommunications(users: DemoUsers): Promise<void> {
	await ownerTx(CO_A, async (tx) => {
		await tx
			.insert(announcement)
			.values({
				id: ANNOUNCEMENT_ID,
				copropertyId: CO_A,
				layer: "informativo",
				title: "Mantenimiento del ascensor",
				body: "El ascensor de la torre 1 estará fuera de servicio el martes de 8:00 a. m. a 12:00 m. Disculpa las molestias.",
				audience: sql`${JSON.stringify({ kind: "conjunto" })}::text::jsonb`,
				createdBy: users.adminA,
				publishedAt: PUBLISHED_AT,
				idempotencyKey: "seed-m6-announcement-1",
				requestFingerprint: "seed-m6-announcement-1",
				createdAt: PUBLISHED_AT,
			})
			.onConflictDoNothing();
		await tx
			.insert(notificationRequest)
			.values({
				id: REQUEST_ID,
				copropertyId: CO_A,
				countryCode: "CO",
				category: "operativa",
				dedupeKey: `communications.notice.published.v1:${ANNOUNCEMENT_ID}`,
				sourceEventId: SOURCE_EVENT_ID,
				announcementId: ANNOUNCEMENT_ID,
				createdAt: PUBLISHED_AT,
			})
			.onConflictDoNothing();
		await tx
			.insert(deliveryAttempt)
			.values([
				{
					id: stableUuid("f2000006", 1),
					copropertyId: CO_A,
					countryCode: "CO",
					requestId: REQUEST_ID,
					recipientId: users.residenteA,
					channel: "in-app",
					status: "delivered",
					providerRef: `in-app:${REQUEST_ID}:${users.residenteA}`,
					createdAt: PUBLISHED_AT,
					updatedAt: PUBLISHED_AT,
				},
				{
					id: stableUuid("f2000006", 2),
					copropertyId: CO_A,
					countryCode: "CO",
					requestId: REQUEST_ID,
					recipientId: users.residenteA,
					channel: "push",
					status: "sent",
					providerRef: `push:${REQUEST_ID}:seed-sub-1`,
					createdAt: PUBLISHED_AT,
					updatedAt: PUBLISHED_AT,
				},
				{
					id: stableUuid("f2000006", 3),
					copropertyId: CO_A,
					countryCode: "CO",
					requestId: REQUEST_ID,
					recipientId: users.residenteA,
					channel: "email",
					status: "queued",
					providerRef: `email:${REQUEST_ID}:${users.residenteA}`,
					createdAt: PUBLISHED_AT,
					updatedAt: PUBLISHED_AT,
				},
			])
			.onConflictDoNothing();

		const [person] = await tx
			.select({ id: persons.id })
			.from(persons)
			.where(and(eq(persons.copropertyId, CO_A), eq(persons.userId, users.residenteA)))
			.limit(1);
		if (person) {
			await tx
				.insert(contactPreference)
				.values({
					id: PREFERENCE_ID,
					personId: person.id,
					copropertyId: CO_A,
					countryCode: "CO",
					channel: "push",
					category: "operativa",
					optInAt: PUBLISHED_AT,
					source: "seed_demo",
					updatedAt: PUBLISHED_AT,
				})
				.onConflictDoNothing();
		}
	});
}
