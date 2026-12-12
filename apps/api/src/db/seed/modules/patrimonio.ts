// Common-property assets (M23 patrimonio) for each demo coproperty. Data in español (Colombia). Idempotent: ids,
// asset codes and idempotency keys are fixed, so a second run hits the same rows and changes nothing. Values are
// referential only (RN-5): *_minor is centavos of COP, and no depreciation is computed (D-5).

import { ownerTx } from "../../../tenant/owner-write.ts";
import { assetActivity, assets } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";
import type { DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const assetId = (co: number, slot: number) =>
	stableUuid("ff000001", co * 100 + slot);
const activityId = (co: number, slot: number) =>
	stableUuid("ff000002", co * 100 + slot);

const ASSET_SLOTS = [
	{
		assetCode: "ASC-001",
		name: "Ascensor torre 1",
		category: "vertical_transport",
		locationZone: "Torre 1, hall de ascensores",
		installDate: "2019-03-15",
		warrantyUntil: "2027-03-15",
		acquisitionValueMinor: 18500000000,
		usefulLifeMonths: 300,
		valueRefMinor: 14200000000,
		status: "operational",
	},
	{
		assetCode: "BOM-001",
		name: "Bomba de presión de agua potable",
		category: "pumping",
		locationZone: "Cuarto de bombas, sótano 1",
		installDate: "2021-07-01",
		warrantyUntil: "2026-12-20",
		acquisitionValueMinor: 4200000000,
		usefulLifeMonths: 180,
		valueRefMinor: 3100000000,
		status: "in_maintenance",
	},
	{
		assetCode: "CCTV-001",
		name: "Sistema de cámaras de portería",
		category: "security_cctv",
		locationZone: "Portería principal",
		installDate: "2023-02-10",
		warrantyUntil: null,
		acquisitionValueMinor: 2600000000,
		usefulLifeMonths: 96,
		valueRefMinor: 1900000000,
		status: "operational",
	},
] as const;

export async function seedPatrimonio(users: DemoUsers): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		const assetRows = ASSET_SLOTS.map((a, i) => ({
			id: assetId(c, i + 1),
			copropertyId,
			countryCode: "CO",
			assetCode: a.assetCode,
			name: a.name,
			category: a.category,
			locationZone: a.locationZone,
			installDate: a.installDate,
			warrantyUntil: a.warrantyUntil,
			acquisitionValueMinor: a.acquisitionValueMinor,
			usefulLifeMonths: a.usefulLifeMonths,
			valueRefMinor: a.valueRefMinor,
			currencyCode: "COP",
			status: a.status,
			createdBy: users.adminA,
			idempotencyKey: `seed-asset-${c}-${i + 1}`,
		}));
		await ownerTx(copropertyId, (tx) =>
			tx.insert(assets).values(assetRows).onConflictDoNothing(),
		);

		// One creation row per asset in the append-only history, as the service writes it (US-1).
		const activityRows = ASSET_SLOTS.map((a, i) => ({
			id: activityId(c, i + 1),
			copropertyId,
			countryCode: "CO",
			assetId: assetId(c, i + 1),
			actorUserId: users.adminA,
			changeType: "create",
			toValue: a.assetCode,
		}));
		await ownerTx(copropertyId, (tx) =>
			tx.insert(assetActivity).values(activityRows).onConflictDoNothing(),
		);
	}
}
