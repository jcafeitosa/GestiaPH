// DIAN numbering and queue (M13 fiscal) for each demo coproperty: one authorized range, two consumed
// consecutives (one registrada, one anulada with its reason, never reused) and one queue item a_emitir
// with its pre-invoice. Idempotent: fixed ids and the unique keys make a second run change nothing.
// The NIT is fictional demo data. Queue money is JSON decimal strings (JSON has no bigint).
//
// DECISIONS (CEO, 2026-12-18). The issuer key follows the DIAN standard: the NIT digits without the check digit
// (technical annex v1.9, Resolución 000165 de 2023). The check digit is not part of the key; it is computed by
// dianCheckDigit (nit-dv.ts). The demo NIT 900123456 has check digit 8. The legacy key 900123456-7 used 7, which is
// not the DIAN value, so that key was wrong as well as unreachable.
// Legacy rows: this is a development database, not production. A database seeded with the legacy key keeps those
// rows and must be reset (docker compose down -v, README.md:102). fiscal_emission_number refuses DELETE, so the
// rows cannot be removed in place.
// Duplicate numbering (former decision e): resolved by not seeding the legacy key any more. A dev database that is
// not reset still holds FE 1 and 2 under "900123456-7"; the reset removes that risk.
//
// Guards that apply to these rows. fiscal_emission_number (migration 0113): the trigger fiscal_emission_number_guard
// refuses every DELETE. It refuses every UPDATE except the single registrada-to-anulada move with its DIAN reason. anulada is final. The identity columns (id, coproperty, issuer, prefix, consecutive, cufe, created_at) are immutable. fiscal_numbering_range
// has only the overlap trigger, no immutability guard.

import { sql } from "drizzle-orm";
import { ownerTx } from "../../../tenant/owner-write.ts";
import { fiscalEmissionNumber, fiscalNumberingRange, fiscalQueueItem } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
// Issuer key is the NIT digits only (6 to 12 digits, see manual-dian NIT). The check digit is not part of it.
const ISSUER_NIT = "900123456";
const PREFIX = "FE";
// Ids of this generation (bb1000xx). Earlier seeds keyed the rows with the check digit ("900123456-7") under bb00000x ids.
// Those rows stay as they are (see the guards above). New ids keep the digits-only rows separate instead of being
// skipped by onConflictDoNothing.

function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** Pre-invoice of the demo queue item in its JSON wire form (money in minor units as decimal strings). */
function demoPreInvoice() {
	return {
		provider: "manual-dian",
		documentType: "factura",
		issuerNit: ISSUER_NIT,
		issuerName: "Conjunto Residencial Los Cedros",
		customerDocType: "CC",
		customerDocNumber: "1012345678",
		customerName: "María Fernanda Gómez",
		currency: "COP",
		issueDate: "2026-12-01",
		paymentMeans: "Transferencia bancaria",
		referencedDocument: null,
		lines: [
			{
				description: "Arriendo salón social",
				quantity: 1,
				unitCode: "EA",
				unitPriceMinor: "15000000",
				baseMinor: "15000000",
				taxRateBps: 1900,
				taxMinor: "2850000",
			},
		],
		subtotalMinor: "15000000",
		taxMinor: "2850000",
		totalMinor: "17850000",
		portalChecklist: [
			"Iniciar sesión con el certificado .PFX del NIT emisor",
			"Elegir el tipo de documento: factura de venta",
			"Registrar en GestiaPH el prefijo, el consecutivo, el CUFE y el hash del XML y del PDF",
		],
	};
}

export async function seedFiscal(): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(fiscalNumberingRange)
				.values({
					id: stableUuid("bb100001", c * 100 + 1),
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
						id: stableUuid("bb100002", c * 100 + 1),
						copropertyId,
						issuerNit: ISSUER_NIT,
						prefix: PREFIX,
						consecutive: 1n,
						state: "registrada",
						cufe: "f".repeat(96),
					},
					{
						id: stableUuid("bb100002", c * 100 + 2),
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
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(fiscalQueueItem)
				.values({
					id: stableUuid("bb100003", c * 100 + 1),
					copropertyId,
					issuerNit: ISSUER_NIT,
					prefix: PREFIX,
					state: "a_emitir",
					preInvoice: sql`${JSON.stringify(demoPreInvoice())}::text::jsonb`,
					anuladas: sql`'[]'::jsonb`,
				})
				.onConflictDoNothing(),
		);
	}
}
