// DIAN numbering and queue (M13 fiscal) for each demo coproperty: one authorized range, two consumed
// consecutives (one registrada, one anulada with its reason, never reused) and one queue item a_emitir
// with its pre-invoice. Idempotent: fixed ids and the unique keys make a second run change nothing.
// The NIT is fictional demo data. Queue money is JSON decimal strings (JSON has no bigint).

import { sql } from "drizzle-orm";
import { ownerTx } from "../../../tenant/owner-write.ts";
import { fiscalEmissionNumber, fiscalNumberingRange, fiscalQueueItem } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
const ISSUER_NIT = "900123456-7";
const PREFIX = "FE";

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
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(fiscalQueueItem)
				.values({
					id: stableUuid("bb000003", c * 100 + 1),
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
