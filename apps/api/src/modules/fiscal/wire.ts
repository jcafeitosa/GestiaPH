// JSON wire form of the fiscal queue (M13). JSON has no bigint, so every money amount crosses the
// HTTP boundary and the database as a decimal string of minor units; the domain keeps bigint.
// One codec for both, so a value stored by an earlier request decodes exactly as it was encoded.
import type {
	PreInvoice as WirePreInvoice,
	QueueItem as WireQueueItem,
} from "@gestiaph/contracts/fiscal";
import type { PreInvoice } from "./providers/provider.ts";
import type { QueueItem } from "./providers/queue.ts";

/** Domain pre-invoice -> JSON (money as decimal strings). */
export function preInvoiceToWire(pre: PreInvoice): WirePreInvoice {
	return {
		provider: pre.provider,
		documentType: pre.documentType,
		issuerNit: pre.issuerNit,
		issuerName: pre.issuerName,
		customerDocType: pre.customerDocType,
		customerDocNumber: pre.customerDocNumber,
		customerName: pre.customerName,
		currency: pre.currency,
		issueDate: pre.issueDate,
		paymentMeans: pre.paymentMeans,
		referencedDocument: pre.referencedDocument,
		lines: pre.lines.map((line) => ({
			description: line.description,
			quantity: line.quantity,
			unitCode: line.unitCode,
			unitPriceMinor: line.unitPriceMinor.toString(),
			baseMinor: line.baseMinor.toString(),
			taxRateBps: line.taxRateBps,
			taxMinor: line.taxMinor.toString(),
		})),
		subtotalMinor: pre.subtotalMinor.toString(),
		taxMinor: pre.taxMinor.toString(),
		totalMinor: pre.totalMinor.toString(),
		portalChecklist: [...pre.portalChecklist],
	};
}

/** JSON -> domain pre-invoice (decimal strings back to bigint). */
export function preInvoiceFromWire(pre: WirePreInvoice): PreInvoice {
	return {
		...pre,
		lines: pre.lines.map((line) => ({
			...line,
			unitPriceMinor: BigInt(line.unitPriceMinor),
			baseMinor: BigInt(line.baseMinor),
			taxMinor: BigInt(line.taxMinor),
		})),
		subtotalMinor: BigInt(pre.subtotalMinor),
		taxMinor: BigInt(pre.taxMinor),
		totalMinor: BigInt(pre.totalMinor),
	};
}

/** Domain queue item -> JSON response body. */
export function queueItemToWire(item: QueueItem): WireQueueItem {
	return {
		id: item.id,
		tenantId: item.tenantId,
		issuerNit: item.issuerNit,
		state: item.state,
		preInvoice: preInvoiceToWire(item.preInvoice),
		record: item.record,
		reason: item.reason,
		anuladas: [...item.anuladas],
	};
}
