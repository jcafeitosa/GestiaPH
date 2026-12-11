// Vendors and contracts (M24 proveedores) for each demo coproperty. Data in español (Colombia). Idempotent: ids and
// idempotency keys are fixed, so a second run hits the same rows and changes nothing.

import { ownerTx } from "../../../tenant/owner-write.ts";
import { contracts, vendors } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";
import type { DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const vendorId = (co: number, slot: number) => stableUuid("dd000001", co * 100 + slot);
const contractId = (co: number, slot: number) => stableUuid("ee000001", co * 100 + slot);

// Fictional companies. The tax ids are invented demo values, not real NIT numbers.
const VENDOR_SLOTS = [
	{
		taxIdType: "NIT",
		taxId: "900512347-1",
		name: "Aseo Integral del Valle S.A.S.",
		category: "aseo",
		contactName: "Marcela Ospina",
		contactEmail: "comercial@aseo-valle.example",
		contactPhone: "+57 601 555 0101",
		status: "active",
		statusReason: null,
	},
	{
		taxIdType: "NIT",
		taxId: "830045218-4",
		name: "Ascensores Andinos Ltda.",
		category: "mantenimiento",
		contactName: "Julián Restrepo",
		contactEmail: "servicio@ascensores-andinos.example",
		contactPhone: "+57 601 555 0102",
		status: "active",
		statusReason: null,
	},
	{
		taxIdType: "NIT",
		taxId: "901234508-6",
		name: "Vigilancia Ciudad Verde Ltda.",
		category: "seguridad",
		contactName: "Patricia Yepes",
		contactEmail: "contratos@vigilancia-cv.example",
		contactPhone: "+57 601 555 0103",
		status: "suspended",
		statusReason: "Póliza de cumplimiento pendiente de renovación",
	},
] as const;

export async function seedProveedores(users: DemoUsers): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		const vendorRows = VENDOR_SLOTS.map((v, i) => ({
			id: vendorId(c, i + 1),
			copropertyId,
			countryCode: "CO",
			taxIdType: v.taxIdType,
			taxId: v.taxId,
			name: v.name,
			category: v.category,
			contactName: v.contactName,
			contactEmail: v.contactEmail,
			contactPhone: v.contactPhone,
			status: v.status,
			statusReason: v.statusReason,
			idempotencyKey: `seed-vendor-${c}-${i + 1}`,
			idempotencyFingerprint: `seed-vendor-${c}-${i + 1}`,
			createdBy: users.adminA,
		}));
		await ownerTx(copropertyId, (tx) =>
			tx.insert(vendors).values(vendorRows).onConflictDoNothing(),
		);

		// Two contracts: one in force, one already expired. Currency is COP (country pack CO).
		const contractRows = [
			{
				id: contractId(c, 1),
				copropertyId,
				countryCode: "CO",
				vendorId: vendorId(c, 1),
				startsOn: "2026-01-01",
				endsOn: "2027-12-31",
				slaText: "Servicio diario de aseo de zonas comunes, lunes a sábado.",
				amountMinor: 1850000000,
				currency: "COP",
				status: "vigente",
				idempotencyKey: `seed-contract-${c}-1`,
				idempotencyFingerprint: `seed-contract-${c}-1`,
				createdBy: users.adminA,
			},
			{
				id: contractId(c, 2),
				copropertyId,
				countryCode: "CO",
				vendorId: vendorId(c, 2),
				startsOn: "2025-06-01",
				endsOn: "2026-11-30",
				slaText: "Mantenimiento preventivo mensual y atención de emergencias en 4 horas.",
				amountMinor: 960000000,
				currency: "COP",
				status: "vencido",
				idempotencyKey: `seed-contract-${c}-2`,
				idempotencyFingerprint: `seed-contract-${c}-2`,
				createdBy: users.adminA,
			},
		];
		await ownerTx(copropertyId, (tx) =>
			tx.insert(contracts).values(contractRows).onConflictDoNothing(),
		);
	}
}
