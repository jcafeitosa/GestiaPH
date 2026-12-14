// Persistence of the M13 "a emitir" queue (fiscal_queue_item, migration 0128). The state machine stays in
// providers/queue.ts; this file only loads and saves its result under the tenant's RLS context.
// A rejection marks the rejected consecutive "anulada" in fiscal_emission_number (store.ts) and records it
// in the item, so a corrected invoice takes the next number and the old one is never reused (#534).
import { and, desc, eq, sql } from "drizzle-orm";
import { fiscalQueueItem } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { EmissionRecord } from "./providers/provider.ts";
import type { QueueItem, QueueState, VoidedNumber } from "./providers/queue.ts";
import { preInvoiceFromWire, preInvoiceToWire } from "./wire.ts";
import type { PreInvoice as WirePreInvoice } from "@gestiaph/contracts/fiscal";

type QueueRow = typeof fiscalQueueItem.$inferSelect;

const UUID_RE =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toQueueItem(row: QueueRow): QueueItem {
	return {
		id: row.id,
		tenantId: row.copropertyId,
		issuerNit: row.issuerNit,
		state: row.state as QueueState,
		preInvoice: preInvoiceFromWire(row.preInvoice as WirePreInvoice),
		record: (row.record as EmissionRecord | null) ?? null,
		reason: row.reason,
		anuladas: (row.anuladas as VoidedNumber[]) ?? [],
	};
}

/** JSONB write through an explicit text cast: the driver must not re-encode an already serialized value. */
function jsonb(value: unknown) {
	return sql`${JSON.stringify(value)}::text::jsonb`;
}

/** Persists a new item of the queue (state a_emitir) for one issuer of the current coproperty. */
export function createQueueItem(
	ctx: TenantContext,
	issuerNit: string,
	prefix: string,
	item: QueueItem,
): Promise<QueueItem> {
	return withTenantContext(ctx, async (tx) => {
		const [row] = await tx
			.insert(fiscalQueueItem)
			.values({
				id: item.id,
				copropertyId: ctx.copropertyId,
				issuerNit,
				prefix,
				state: item.state,
				preInvoice: jsonb(preInvoiceToWire(item.preInvoice)),
				record: item.record === null ? null : jsonb(item.record),
				reason: item.reason,
				anuladas: jsonb([...item.anuladas]),
			})
			.returning();
		if (!row) throw new Error("fiscal queue insert returned no row");
		return toQueueItem(row);
	});
}

/** Lists the queue of one issuer, newest first, optionally filtered by state. */
export function listQueueItems(
	ctx: TenantContext,
	issuerNit: string,
	prefix: string,
	state?: QueueState,
): Promise<QueueItem[]> {
	return withTenantContext(ctx, async (tx) => {
		const rows = await tx
			.select()
			.from(fiscalQueueItem)
			.where(
				and(
					eq(fiscalQueueItem.issuerNit, issuerNit),
					eq(fiscalQueueItem.prefix, prefix),
					state ? eq(fiscalQueueItem.state, state) : undefined,
				),
			)
			.orderBy(desc(fiscalQueueItem.createdAt));
		return rows.map(toQueueItem);
	});
}

/**
 * Loads one item of the issuer. `forUpdate` locks the row for the rest of the request transaction, so two
 * events on the same item cannot both read the same state and overwrite each other.
 */
export function getQueueItem(
	ctx: TenantContext,
	issuerNit: string,
	prefix: string,
	itemId: string,
	options: { forUpdate?: boolean } = {},
): Promise<QueueItem | null> {
	if (!UUID_RE.test(itemId)) return Promise.resolve(null);
	return withTenantContext(ctx, async (tx) => {
		const query = tx
			.select()
			.from(fiscalQueueItem)
			.where(
				and(
					eq(fiscalQueueItem.id, itemId),
					eq(fiscalQueueItem.issuerNit, issuerNit),
					eq(fiscalQueueItem.prefix, prefix),
				),
			)
			.limit(1);
		const [row] = options.forUpdate ? await query.for("update") : await query;
		return row ? toQueueItem(row) : null;
	});
}

/** Saves the new state of an item after a queue event. */
export function saveQueueItem(
	ctx: TenantContext,
	item: QueueItem,
): Promise<QueueItem> {
	return withTenantContext(ctx, async (tx) => {
		const [row] = await tx
			.update(fiscalQueueItem)
			.set({
				state: item.state,
				record: item.record === null ? null : jsonb(item.record),
				reason: item.reason,
				anuladas: jsonb([...item.anuladas]),
				updatedAt: new Date(),
			})
			.where(
				and(
					eq(fiscalQueueItem.id, item.id),
					eq(fiscalQueueItem.issuerNit, item.issuerNit),
				),
			)
			.returning();
		if (!row) throw new Error("fiscal queue item not found while saving");
		return toQueueItem(row);
	});
}
