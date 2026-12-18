// Insurance policies, claims and risk items (M26 seguros) for each demo coproperty. Data in español (Colombia).
// Idempotent: ids and idempotency keys are fixed, so a second run hits the same rows and changes nothing.
// Amounts are *_minor = centavos of COP (RN-8). The insurer is fictional demo data.

import { ownerTx } from "../../../tenant/owner-write.ts";
import { insuranceClaims, insurancePolicies, insuranceRiskItems } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";
import type { DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const policyId = (co: number, slot: number) => stableUuid("aa000001", co * 100 + slot);
const claimId = (co: number, slot: number) => stableUuid("aa000002", co * 100 + slot);
const riskId = (co: number, slot: number) => stableUuid("aa000003", co * 100 + slot);

const POLICY_SLOTS = [
	{
		policyNumber: "TR-2026-001",
		policyKind: "todo_riesgo",
		coverageSummary: "Todo riesgo de zonas comunes: incendio, inundación y daños por agua.",
		startDate: "2026-01-01",
		endDate: "2027-01-01",
		premiumMinor: 4850000000,
		deductibleMinor: 250000000,
	},
	{
		policyNumber: "RC-2026-002",
		policyKind: "responsabilidad_civil",
		coverageSummary: "Responsabilidad civil extracontractual de la copropiedad.",
		startDate: "2026-03-01",
		endDate: "2027-03-01",
		premiumMinor: 1620000000,
		deductibleMinor: 100000000,
	},
] as const;

export async function seedSeguros(users: DemoUsers): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		const policyRows = POLICY_SLOTS.map((p, i) => ({
			id: policyId(c, i + 1),
			copropertyId,
			countryCode: "CO",
			insurerName: "Aseguradora Demo Andina S.A.",
			policyNumber: p.policyNumber,
			policyKind: p.policyKind,
			coverageSummary: p.coverageSummary,
			startDate: p.startDate,
			endDate: p.endDate,
			premiumMinor: p.premiumMinor,
			deductibleMinor: p.deductibleMinor,
			currencyCode: "COP",
			status: "vigente",
			createdBy: users.adminA,
			idempotencyKey: `seed-policy-${c}-${i + 1}`,
			requestHash: "d".repeat(64),
		}));
		await ownerTx(copropertyId, (tx) => tx.insert(insurancePolicies).values(policyRows).onConflictDoNothing());

		// One claim in review against the todo-riesgo policy; no payment recorded yet.
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(insuranceClaims)
				.values({
					id: claimId(c, 1),
					copropertyId,
					countryCode: "CO",
					policyId: policyId(c, 1),
					insurerClaimNumber: "SIN-2026-1042",
					occurredOn: "2026-11-18",
					description: "Daños por agua en el hall del primer piso tras rotura de tubería.",
					insurerStatus: "under_review",
					amountClaimedMinor: 380000000,
					createdBy: users.adminA,
					idempotencyKey: `seed-claim-${c}-1`,
					requestHash: "e".repeat(64),
				})
				.onConflictDoNothing(),
		);

		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(insuranceRiskItems)
				.values({
					id: riskId(c, 1),
					copropertyId,
					countryCode: "CO",
					area: "Cuarto de bombas",
					riskDescription: "Inundación del sótano por falla de la bomba de presión.",
					probability: 2,
					impact: 4,
					score: 8,
					mitigationPlan: "Mantenimiento preventivo trimestral y sensor de nivel con alerta a portería.",
					reviewDueOn: "2027-02-01",
					ownerUserId: users.adminA,
					createdBy: users.adminA,
				})
				.onConflictDoNothing(),
		);
	}
}
