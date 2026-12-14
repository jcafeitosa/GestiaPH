// Lote 12.1 do inventario de seed (docs/engineering/banco-de-dados/seed-demo.md): dinheiro/portaria P0.
// Per demo coproperty: published coefficient version whose six unit values sum exactly 100 (Ley 675),
// two Wompi payment intents for the administracion cuota (one approved, one pending; D20: only the
// coproperty cuota is paid in the app) and two on-call contacts with their create audit rows.
// The lote's `announcement` table is seeded by the M6 comunicaciones delivery, not duplicated here.
// Synthetic es-CO data, stable ids, idempotent: a rerun hits the same rows and changes nothing.

import { and, eq } from "drizzle-orm";
import { ownerTx } from "../../../tenant/owner-write.ts";
import {
	billingCharges,
	coefficientValues,
	coefficientVersions,
	oncallContact,
	oncallContactAudit,
	paymentAllocations,
	paymentIntents,
	paymentSettlements,
} from "../../schema.ts";
import { paymentReference } from "../../../payments/reference.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";
import type { DemoUserKey, DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

// Six units per coproperty (seed/modules/residents.ts: aa000001, co * 100 + slot).
const unitId = (co: number, i: number) =>
	`aa000001-0000-4000-8000-${String(co * 100 + i).padStart(12, "0")}`;

// Coefficient of copropiedad per unit; the six values sum exactly 100.
const COEFFICIENTS = [
	"18.500000",
	"16.500000",
	"17.000000",
	"16.000000",
	"16.500000",
	"15.500000",
] as const;

const PAYER: DemoUserKey[] = [
	"copropietarioA",
	"copropietarioB",
	"copropietarioC",
];
const ADMIN: DemoUserKey[] = ["adminA", "adminA", "adminC"];

// Fictional on-call contacts (demo numbers, never a real phone).
const ONCALL = [
	{
		fullName: "Turno de portería principal",
		schedule: "Lunes a domingo, 06:00 a 18:00",
	},
	{
		fullName: "Turno de portería nocturna",
		schedule: "Lunes a domingo, 18:00 a 06:00",
	},
] as const;

function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

export async function seedCarteraPorteria(users: DemoUsers): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		const versionId = stableUuid("12100001", c * 100 + 1);
		await ownerTx(copropertyId, async (tx) => {
			await tx
				.insert(coefficientVersions)
				.values({
					id: versionId,
					copropertyId,
					countryCode: "CO",
					version: 1,
					validFrom: "2026-01-01",
					// RN-3 trigger: values can only be added to a draft; published below, after the values.
					status: "draft",
				})
				.onConflictDoNothing();
			// Rerun: the version is already published and its values immutable (RN-3), so only
			// insert values when none exist yet; ON CONFLICT alone would still fire the trigger.
			const existing = await tx
				.select({ unitId: coefficientValues.unitId })
				.from(coefficientValues)
				.where(eq(coefficientValues.versionId, versionId))
				.limit(1);
			if (existing.length === 0) {
				await tx.insert(coefficientValues).values(
					COEFFICIENTS.map((value, i) => ({
						versionId,
						unitId: unitId(c, i),
						copropertyId,
						value,
					})),
				);
			}
			await tx
				.update(coefficientVersions)
				.set({ status: "published" })
				.where(
					and(
						eq(coefficientVersions.id, versionId),
						eq(coefficientVersions.status, "draft"),
					),
				);
			await tx
				.insert(paymentIntents)
				.values([
					{
						id: stableUuid("12100002", c * 100 + 1),
						copropertyId,
						reference: paymentReference(copropertyId, "DEMO0001"),
						amountMinor: 45_000_000n,
						currency: "COP",
						status: "approved",
						unitId: unitId(c, 0),
						createdByUserId: users[PAYER[c] ?? "copropietarioA"],
					},
					{
						id: stableUuid("12100002", c * 100 + 2),
						copropertyId,
						reference: paymentReference(copropertyId, "DEMO0002"),
						amountMinor: 45_000_000n,
						currency: "COP",
						status: "pending",
						unitId: unitId(c, 0),
						createdByUserId: users[PAYER[c] ?? "copropietarioA"],
					},
				])
				.onConflictDoNothing();
			// One settled November charge (with its settlement and allocation) and one open December
			// charge, so Mi cuenta has a real statement to show.
			await tx
				.insert(billingCharges)
				.values([
					{
						id: stableUuid("12100005", c * 100 + 1),
						copropertyId,
						countryCode: "CO",
						unitId: unitId(c, 0),
						period: "2026-11-01",
						concept: "Cuota de administración",
						amountMinor: 45_000_000n,
						fundKind: "operativo",
						dueDate: "2026-11-15",
						status: "settled",
						createdBy: users[ADMIN[c] ?? "adminA"],
					},
					{
						id: stableUuid("12100005", c * 100 + 2),
						copropertyId,
						countryCode: "CO",
						unitId: unitId(c, 0),
						period: "2026-12-01",
						concept: "Cuota de administración",
						amountMinor: 45_000_000n,
						fundKind: "operativo",
						dueDate: "2026-12-15",
						status: "open",
						createdBy: users[ADMIN[c] ?? "adminA"],
					},
				])
				.onConflictDoNothing();
			await tx
				.insert(paymentSettlements)
				.values({
					id: stableUuid("12100006", c * 100 + 1),
					copropertyId,
					paymentIntentId: stableUuid("12100002", c * 100 + 1),
					wompiTransactionId: `DEMO-WOMPI-${c + 1}-202611`,
					amountMinor: 45_000_000n,
				})
				.onConflictDoNothing();
			await tx
				.insert(paymentAllocations)
				.values({
					id: stableUuid("12100007", c * 100 + 1),
					copropertyId,
					settlementId: stableUuid("12100006", c * 100 + 1),
					chargeId: stableUuid("12100005", c * 100 + 1),
					fundKind: "operativo",
					capitalAmountMinor: 45_000_000n,
					amountMinor: 45_000_000n,
					createdBy: "seed",
				})
				.onConflictDoNothing();
			await tx
				.insert(oncallContact)
				.values(
					ONCALL.map((contact, i) => ({
						id: stableUuid("12100003", c * 100 + i + 1),
						copropertyId,
						fullName: contact.fullName,
						phone: `+57 300 000 01${c}${i}`,
						schedule: contact.schedule,
						escalationOrder: i + 1,
					})),
				)
				.onConflictDoNothing();
			await tx
				.insert(oncallContactAudit)
				.values(
					ONCALL.map((contact, i) => ({
						id: stableUuid("12100004", c * 100 + i + 1),
						copropertyId,
						contactId: stableUuid("12100003", c * 100 + i + 1),
						action: "create",
						actorUserId: users[ADMIN[c] ?? "adminA"],
						after: {
							fullName: contact.fullName,
							schedule: contact.schedule,
							escalationOrder: i + 1,
						},
					})),
				)
				.onConflictDoNothing();
		});
	}
}
