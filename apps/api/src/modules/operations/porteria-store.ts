// M3 portería persistence: walk-in entries (visitor_log), pre-authorized visits (visits + visit_events), the per-tenant
// document keys and the retention purge. Every function runs inside withTenantContext, so RLS applies to the app role.
// Marker: [RESOLVIDO-PROVISORIO, revisao juridica pendente] for the privacy rules (CISO review 2026-12-10).

import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { units, visitEvents, visitorDocKey, visitorLog, visits } from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  blindIndex,
  DOCUMENT_COLUMN,
  documentAad,
  documentKeyId,
  DocumentCryptoError,
  keyWrapAad,
  masterKey,
  newKey,
  newKeyId,
  normalizeDocumentNumber,
  open,
  openDocument,
  seal,
  sealDocument,
} from "./visitor-document-crypto.ts";
import { checkVisitTransition, type VisitActor, type VisitStatus } from "./visitor-policy.ts";

export type WalkInRecord = { id: string; visitor_name: string; checked_in_at: string };

export type PreAuthRecord = {
  id: string;
  unit_id: string;
  visitor_name: string;
  status: string;
  valid_from: string;
  valid_to: string;
};

const iso = (d: Date): string => d.toISOString();

type TenantKeys = { keyVersion: number; keyId: string; dek: Buffer; blindKey: Buffer };

/** Loads the latest tenant key row, or the row with the given key id (used to open a stored envelope). */
async function loadKeyRow(tx: DbTx, copropertyId: string, keyId?: string) {
  const where =
    keyId === undefined
      ? eq(visitorDocKey.copropertyId, copropertyId)
      : and(eq(visitorDocKey.copropertyId, copropertyId), eq(visitorDocKey.keyId, keyId));
  const [row] = await tx.select().from(visitorDocKey).where(where).orderBy(desc(visitorDocKey.keyVersion)).limit(1);
  return row ?? null;
}

function unwrapKeys(row: {
  copropertyId: string;
  keyVersion: number;
  keyId: string;
  wrappedDek: Buffer;
  wrappedBlindKey: Buffer;
}): TenantKeys {
  const master = masterKey();
  return {
    keyVersion: row.keyVersion,
    keyId: row.keyId,
    dek: open(master, Buffer.from(row.wrappedDek), keyWrapAad(row.copropertyId, row.keyVersion, "dek", row.keyId)),
    blindKey: open(master, Buffer.from(row.wrappedBlindKey), keyWrapAad(row.copropertyId, row.keyVersion, "blind", row.keyId)),
  };
}

/**
 * The tenant's current document key. Created on first use: the DEK and the blind-index key are generated, wrapped by
 * the master key, and stored. The wrap is bound to coproperty and version (AAD), so the wrapped bytes cannot be moved.
 */
async function tenantKeys(tx: DbTx, copropertyId: string): Promise<TenantKeys> {
  const existing = await loadKeyRow(tx, copropertyId);
  if (existing) return unwrapKeys(existing);
  const master = masterKey();
  const dek = newKey();
  const blind = newKey();
  const keyId = newKeyId();
  await tx
    .insert(visitorDocKey)
    .values({
      copropertyId,
      keyVersion: 1,
      keyId,
      wrappedDek: seal(master, dek, keyWrapAad(copropertyId, 1, "dek", keyId)),
      wrappedBlindKey: seal(master, blind, keyWrapAad(copropertyId, 1, "blind", keyId)),
    })
    .onConflictDoNothing();
  const created = await loadKeyRow(tx, copropertyId);
  if (!created) throw new Error("visitor document key was not stored");
  return unwrapKeys(created);
}

export type WalkInInput = {
  visitorName: string;
  /** Document type/number are a sealed pair; both null is the minimised synthetic walk-in (#421). */
  documentType: string | null;
  documentNumber: string | null;
  clientEventId: string | null;
  /** Unit that receives the visitor. Optional; when set it must belong to the tenant (else UnknownUnitError). */
  unitId?: string | null;
  destination?: string | null;
  now?: Date;
};

/** The unit_id of a walk-in is not a unit of the tenant. The route answers 404 (no cross-tenant hint). */
export class UnknownUnitError extends Error {
  constructor() {
    super("unknown_unit");
    this.name = "UnknownUnitError";
  }
}

/**
 * Registers a walk-in entry (RN-1). The document number is normalised, then sealed (envelope names the key id) before
 * the insert. A repeated client_event_id returns the original row (RN-6) and writes nothing, so a replay after a lost
 * connection creates one entry.
 */
export function registerWalkIn(ctx: TenantContext, input: WalkInInput): Promise<{ row: WalkInRecord; replayed: boolean }> {
  return withTenantContext(ctx, async (tx) => {
    const toRecord = (r: typeof visitorLog.$inferSelect): WalkInRecord => ({
      id: r.id,
      visitor_name: r.visitorName ?? "",
      checked_in_at: iso(r.checkedInAt),
    });
    const findByEvent = async () => {
      if (!input.clientEventId) return null;
      const [found] = await tx
        .select()
        .from(visitorLog)
        .where(and(eq(visitorLog.copropertyId, ctx.copropertyId), eq(visitorLog.clientEventId, input.clientEventId)))
        .limit(1);
      return found ?? null;
    };

    const previous = await findByEvent();
    if (previous) return { row: toRecord(previous), replayed: true };

    const unitId = input.unitId ?? null;
    if (unitId !== null) {
      const [unitRow] = await tx
        .select({ id: units.id })
        .from(units)
        .where(and(eq(units.id, unitId), eq(units.copropertyId, ctx.copropertyId)))
        .limit(1);
      if (!unitRow) throw new UnknownUnitError();
    }

    const id = `vis-${randomUUID()}`;
    // Minimised walk-in (synthetic intake, #421): no document, no tenant key material touched.
    const rawDocument = input.documentNumber === null ? null : normalizeDocumentNumber(input.documentNumber);
    const document =
      rawDocument === null || rawDocument === "" || input.documentType === null
        ? null
        : { type: input.documentType, number: rawDocument };
    const keys = document === null ? null : await tenantKeys(tx, ctx.copropertyId);
    const aad = documentAad({ copropertyId: ctx.copropertyId, rowId: id, column: DOCUMENT_COLUMN });
    const [inserted] = await tx
      .insert(visitorLog)
      .values({
        id,
        copropertyId: ctx.copropertyId,
        visitorName: input.visitorName.trim(),
        checkedInAt: input.now ?? new Date(),
        clientEventId: input.clientEventId,
        documentType: document?.type ?? null,
        documentNumberEnc:
          document === null || keys === null
            ? null
            : sealDocument(keys.dek, keys.keyId, Buffer.from(document.number, "utf8"), aad),
        documentNumberKeyVersion: keys?.keyVersion ?? null,
        documentNumberKeyId: keys?.keyId ?? null,
        documentBlindIndex:
          document === null || keys === null ? null : blindIndex(keys.blindKey, document.type, document.number),
        unitId,
        destination: input.destination ?? null,
      })
      .onConflictDoNothing({ target: [visitorLog.copropertyId, visitorLog.clientEventId] })
      .returning();
    if (inserted) return { row: toRecord(inserted), replayed: false };

    // Another request with the same client_event_id committed first (race). Return its row.
    const winner = await findByEvent();
    if (!winner) throw new Error("walk-in idempotency conflict without a stored row");
    return { row: toRecord(winner), replayed: true };
  });
}

export type PreAuthInput = {
  unitId: string;
  visitorName: string;
  validFrom: Date;
  validTo: Date;
  clientEventId: string | null;
  hostUserId: string;
  now?: Date;
};

export type PreAuthResult =
  | { ok: true; visit: PreAuthRecord; replayed: boolean }
  | { ok: false; code: "unknown_unit" };

/**
 * Stores a pre-authorization (status planned) and its `created` event in one transaction. The unit must belong to the
 * tenant; a repeated client_event_id returns the original visit (RN-6). No document is stored for a pre-authorization.
 */
export function createPreAuthorization(ctx: TenantContext, input: PreAuthInput): Promise<PreAuthResult> {
  return withTenantContext(ctx, async (tx): Promise<PreAuthResult> => {
    const toRecord = (v: typeof visits.$inferSelect): PreAuthRecord => ({
      id: v.id,
      unit_id: v.unitId,
      visitor_name: v.visitorName ?? "",
      status: v.status,
      valid_from: iso(v.validFrom),
      valid_to: iso(v.validTo),
    });
    const findByEvent = async () => {
      if (!input.clientEventId) return null;
      const [found] = await tx
        .select()
        .from(visits)
        .where(and(eq(visits.copropertyId, ctx.copropertyId), eq(visits.clientEventId, input.clientEventId)))
        .limit(1);
      return found ?? null;
    };

    const [unitRow] = await tx
      .select({ countryCode: units.countryCode })
      .from(units)
      .where(and(eq(units.id, input.unitId), eq(units.copropertyId, ctx.copropertyId)))
      .limit(1);
    if (!unitRow) return { ok: false, code: "unknown_unit" };

    const previous = await findByEvent();
    if (previous) return { ok: true, visit: toRecord(previous), replayed: true };

    const now = input.now ?? new Date();
    const [inserted] = await tx
      .insert(visits)
      .values({
        copropertyId: ctx.copropertyId,
        countryCode: unitRow.countryCode,
        unitId: input.unitId,
        hostUserId: input.hostUserId,
        visitorName: input.visitorName.trim(),
        kind: "pre_registered",
        status: "planned",
        validFrom: input.validFrom,
        validTo: input.validTo,
        clientEventId: input.clientEventId,
      })
      .onConflictDoNothing({ target: [visits.copropertyId, visits.clientEventId] })
      .returning();
    if (!inserted) {
      const winner = await findByEvent();
      if (!winner) throw new Error("visit idempotency conflict without a stored row");
      return { ok: true, visit: toRecord(winner), replayed: true };
    }

    await tx.insert(visitEvents).values({
      copropertyId: ctx.copropertyId,
      countryCode: unitRow.countryCode,
      visitId: inserted.id,
      type: "created",
      actorUserId: input.hostUserId,
      occurredAt: now,
    });
    return { ok: true, visit: toRecord(inserted), replayed: false };
  });
}

/**
 * Decrypts the document number of one walk-in row. NOT ROUTED, on purpose: any decrypt route (the detail screen) must
 * first write an audit record of the read (CISO review P1 / item 1, "no decrypt route without audit"). Do not wire
 * this function to an HTTP route until that audit record exists. Returns null when the row has no document (purged).
 */
export function openWalkInDocumentNumber(ctx: TenantContext, rowId: string): Promise<string | null> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx.select().from(visitorLog).where(eq(visitorLog.id, rowId)).limit(1);
    if (!row?.documentNumberEnc || row.documentNumberKeyId === null) return null;
    const sealed = Buffer.from(row.documentNumberEnc);
    // The key id inside the envelope must be the one the row recorded; the envelope is bound to it as AAD as well.
    if (documentKeyId(sealed) !== row.documentNumberKeyId) throw new DocumentCryptoError("key id mismatch");
    const keyRow = await loadKeyRow(tx, ctx.copropertyId, row.documentNumberKeyId);
    if (!keyRow) throw new DocumentCryptoError("no key for this id");
    const keys = unwrapKeys(keyRow);
    const aad = documentAad({ copropertyId: ctx.copropertyId, rowId: row.id, column: DOCUMENT_COLUMN });
    return openDocument(keys.dek, sealed, aad);
  });
}

/**
 * Retention purge (RN-9, D-7, CISO P1-1/P1-2): anonymises walk-ins (visitor_log) and pre-authorized visit names
 * (visits) past retention. Runs the SQL function visitor_log_purge_expired, which checks the tenant GUC and keeps the
 * rows for statistics. Returns the number of rows anonymised in both tables.
 */
export function purgeExpiredVisitorDocuments(ctx: TenantContext, retentionDays: number): Promise<number> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx.execute<{ n: number }>(
      sql`select visitor_log_purge_expired(${ctx.copropertyId}::uuid, make_interval(days => ${retentionDays})) as n`,
    );
    return Number(rows[0]?.n ?? 0);
  });
}

export type CheckOutRecord = {
	id: string;
	kind: "walk_in" | "pre_registered";
	status: "checked_out";
	checked_out_at: string;
};

export type CheckOutResult =
	| { ok: true; record: CheckOutRecord; replayed: boolean }
	| { ok: false; code: "not_found" | "record_purged" | "invalid_transition" };

/**
 * Check-out of a walk-in (visitor_log). Sets checked_out_at once; the grant is UPDATE(checked_out_at) only and the
 * guard trigger refuses a second change. A repeated call answers the original instant (idempotent, replayed true).
 * Purged rows are refused. No personal data is read or returned.
 */
export function checkOutWalkIn(
	ctx: TenantContext,
	rowId: string,
	now: Date = new Date(),
): Promise<CheckOutResult> {
	return withTenantContext(ctx, async (tx): Promise<CheckOutResult> => {
		const [updated] = await tx
			.update(visitorLog)
			.set({ checkedOutAt: now })
			.where(
				and(
					eq(visitorLog.copropertyId, ctx.copropertyId),
					eq(visitorLog.id, rowId),
					isNull(visitorLog.checkedOutAt),
					isNull(visitorLog.purgedAt),
				),
			)
			.returning({ id: visitorLog.id, checkedOutAt: visitorLog.checkedOutAt });
		if (updated?.checkedOutAt) {
			return {
				ok: true,
				record: {
					id: updated.id,
					kind: "walk_in",
					status: "checked_out",
					checked_out_at: iso(updated.checkedOutAt),
				},
				replayed: false,
			};
		}

		const [row] = await tx
			.select({
				id: visitorLog.id,
				checkedOutAt: visitorLog.checkedOutAt,
				purgedAt: visitorLog.purgedAt,
			})
			.from(visitorLog)
			.where(
				and(
					eq(visitorLog.copropertyId, ctx.copropertyId),
					eq(visitorLog.id, rowId),
				),
			)
			.limit(1);
		if (!row) return { ok: false, code: "not_found" };
		if (row.purgedAt) return { ok: false, code: "record_purged" };
		if (!row.checkedOutAt) throw new Error("walk-in check-out not stored");
		return {
			ok: true,
			record: {
				id: row.id,
				kind: "walk_in",
				status: "checked_out",
				checked_out_at: iso(row.checkedOutAt),
			},
			replayed: true,
		};
	});
}

/**
 * Check-out of a pre-authorized visit. The transition is checked by the pure rule (only checked_in may move to
 * checked_out; the gate actor is porteria or admin). The status change and its `checked_out` bitácora event are
 * written in one transaction. A repeated call answers the original checked_out instant.
 */
export function checkOutPreAuthorized(
	ctx: TenantContext,
	visitId: string,
	actor: Extract<VisitActor, "porteria" | "admin">,
	now: Date = new Date(),
): Promise<CheckOutResult> {
	return withTenantContext(ctx, async (tx): Promise<CheckOutResult> => {
		const replay = (v: {
			id: string;
			checkedOutAt: Date | null;
		}): CheckOutResult => ({
			ok: true,
			record: {
				id: v.id,
				kind: "pre_registered",
				status: "checked_out",
				checked_out_at: iso(v.checkedOutAt ?? now),
			},
			replayed: true,
		});

		const [current] = await tx
			.select()
			.from(visits)
			.where(
				and(eq(visits.copropertyId, ctx.copropertyId), eq(visits.id, visitId)),
			)
			.limit(1);
		if (!current) return { ok: false, code: "not_found" };
		if (current.purgedAt) return { ok: false, code: "record_purged" };
		if (current.status === "checked_out" && current.checkedOutAt)
			return replay(current);

		const gate = checkVisitTransition(
			current.status as VisitStatus,
			"checked_out",
			actor,
		);
		if (!gate.ok) return { ok: false, code: "invalid_transition" };

		const [updated] = await tx
			.update(visits)
			.set({ status: "checked_out", checkedOutAt: now })
			.where(
				and(
					eq(visits.copropertyId, ctx.copropertyId),
					eq(visits.id, visitId),
					eq(visits.status, "checked_in"),
					isNull(visits.purgedAt),
				),
			)
			.returning();
		if (!updated) {
			// A concurrent check-out won the row. Answer its result, or refuse if the visit moved elsewhere.
			const [after] = await tx
				.select()
				.from(visits)
				.where(
					and(
						eq(visits.copropertyId, ctx.copropertyId),
						eq(visits.id, visitId),
					),
				)
				.limit(1);
			if (after?.status === "checked_out" && after.checkedOutAt)
				return replay(after);
			return { ok: false, code: "invalid_transition" };
		}

		await tx.insert(visitEvents).values({
			copropertyId: ctx.copropertyId,
			countryCode: current.countryCode,
			visitId,
			type: "checked_out",
			actorUserId: ctx.userId,
			occurredAt: now,
		});
		return {
			ok: true,
			record: {
				id: visitId,
				kind: "pre_registered",
				status: "checked_out",
				checked_out_at: iso(now),
			},
			replayed: false,
		};
	});
}

export type OpenVisit = {
	id: string;
	kind: "walk_in" | "pre_registered";
	status: "checked_in";
	unit_id: string | null;
	visitor_name: string;
	destination: string | null;
	checked_in_at: string;
};

/**
 * Open visits of the coproperty: walk-ins not yet checked out, and pre-authorized visits checked in. Only the fields
 * the gate desk needs; no document column is selected.
 */
export async function listOpenVisits(ctx: TenantContext): Promise<OpenVisit[]> {
	return withTenantContext(ctx, async (tx) => {
		const walkIns = await tx
			.select({
				id: visitorLog.id,
				unitId: visitorLog.unitId,
				visitorName: visitorLog.visitorName,
				destination: visitorLog.destination,
				checkedInAt: visitorLog.checkedInAt,
			})
			.from(visitorLog)
			.where(
				and(
					eq(visitorLog.copropertyId, ctx.copropertyId),
					isNull(visitorLog.checkedOutAt),
					isNull(visitorLog.purgedAt),
				),
			)
			.orderBy(visitorLog.checkedInAt);
		const preAuth = await tx
			.select({
				id: visits.id,
				unitId: visits.unitId,
				visitorName: visits.visitorName,
				checkedInAt: visits.checkedInAt,
			})
			.from(visits)
			.where(
				and(
					eq(visits.copropertyId, ctx.copropertyId),
					eq(visits.status, "checked_in"),
					isNull(visits.purgedAt),
				),
			)
			.orderBy(visits.checkedInAt);

		return [
			...walkIns.map((w) => ({
				id: w.id,
				kind: "walk_in" as const,
				status: "checked_in" as const,
				unit_id: w.unitId,
				visitor_name: w.visitorName ?? "",
				destination: w.destination,
				checked_in_at: iso(w.checkedInAt),
			})),
			...preAuth.map((v) => ({
				id: v.id,
				kind: "pre_registered" as const,
				status: "checked_in" as const,
				unit_id: v.unitId,
				visitor_name: v.visitorName ?? "",
				destination: null,
				checked_in_at: v.checkedInAt ? iso(v.checkedInAt) : "",
			})),
		];
	});
}
