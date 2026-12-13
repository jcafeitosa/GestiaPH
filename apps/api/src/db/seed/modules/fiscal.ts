// DIAN numbering (M13 fiscal) for each demo coproperty: one authorized range and two consumed consecutives
// (one registrada, one anulada with its reason, never reused). Idempotent: fixed ids and the unique
// (coproperty, issuer, prefix, consecutive) key make a second run change nothing. The NIT is fictional demo data.

import { ownerTx } from "../../../tenant/owner-write.ts";
import { fiscalEmissionNumber, fiscalNumberingRange } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
const ISSUER_NIT = "900123456-7";
const PREFIX = "FE";

function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

export async function seedFiscal(): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(fiscalNumberingRange)
				.values({
					id: stableUuid("bb000001", c * 100 + 1),
					copropertyId,
					issuerNit: ISSUER_NIT,
					prefix: PREFIX,
					rangeFrom: 1n,
					rangeTo: 10000n,
					validUntil: "2027-12-31",
				})
				.onConflictDoNothing(),
		);
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(fiscalEmissionNumber)
				.values([
					{
						id: stableUuid("bb000002", c * 100 + 1),
						copropertyId,
						issuerNit: ISSUER_NIT,
						prefix: PREFIX,
						consecutive: 1n,
						state: "registrada",
						cufe: "f".repeat(96),
					},
					{
						id: stableUuid("bb000002", c * 100 + 2),
						copropertyId,
						issuerNit: ISSUER_NIT,
						prefix: PREFIX,
						consecutive: 2n,
						state: "anulada",
						reason: "Documento rechazado por la DIAN; consecutivo no reutilizable.",
					},
				])
				.onConflictDoNothing(),
		);
	}
}
