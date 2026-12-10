// Postgres adapter for the M72 repository port. It is bound to one transaction: the caller opens it with
// withTenantContext, so FORCE RLS scopes every statement to the coproperty of that transaction. The explicit
// coproperty filters are a second guard, not the only one: a row of another coproperty is invisible to this
// transaction whatever filter the port receives. Unique violations propagate; the service maps them.
import { and, asc, eq, inArray } from "drizzle-orm";
import type { DbTx } from "../../tenant/rls.ts";
import type { TimeWindow, DocumentType, ApprovalMode, AuthorizationStatus, AccessKind, ReaderKind } from "./worker-authorization-policy.ts";
import type {
  AccessEventRecord,
  AuthorizationRecord,
  WorkerAuthorizationRepository,
  WorkerRecord,
} from "./worker-authorization-repository.ts";
import { worker, workerAccessEvent, workerAuthorization, workerSettings } from "../../db/schema.ts";

type WorkerRow = typeof worker.$inferSelect;
type AuthRow = typeof workerAuthorization.$inferSelect;
type EventRow = typeof workerAccessEvent.$inferSelect;

const toWorker = (r: WorkerRow): WorkerRecord => ({
  id: r.id,
  documentType: r.documentType as DocumentType,
  documentLookupKey: r.documentLookupKey,
  documentEnc: r.documentEnc,
  documentKeyVersion: r.documentKeyVersion,
  firstName: r.firstName,
  secondName: r.secondName,
  firstSurname: r.firstSurname,
  secondSurname: r.secondSurname,
  createdAt: r.createdAt,
});

const toAuth = (r: AuthRow): AuthorizationRecord => ({
  id: r.id,
  unitId: r.unitId,
  workerId: r.workerId,
  requestedByUserId: r.requestedByUserId,
  serviceType: r.serviceType,
  validFrom: r.validFrom,
  validTo: r.validTo,
  weekdays: r.weekdays,
  window: { startMinute: r.windowStart, endMinute: r.windowEnd } satisfies TimeWindow,
  approvalMode: r.approvalMode as ApprovalMode,
  status: r.status as AuthorizationStatus,
  supplierId: r.supplierId,
  notes: r.notes,
  decidedBy: r.decidedBy,
  decidedAt: r.decidedAt,
  revokedBy: r.revokedBy,
  revokedAt: r.revokedAt,
  revokeReason: r.revokeReason,
  version: r.version,
  createdAt: r.createdAt,
});

const toEvent = (r: EventRow): AccessEventRecord => ({
  seq: r.seq,
  id: r.id,
  authorizationId: r.authorizationId,
  workerId: r.workerId,
  kind: r.kind as AccessKind,
  reason: r.reason,
  reader: r.reader as ReaderKind | null,
  clientEventId: r.clientEventId,
  recordedBy: r.recordedBy,
  occurredAt: r.occurredAt,
});

export function createPostgresWorkerAuthorizationRepository(tx: DbTx): WorkerAuthorizationRepository {
  return {
    async findWorkerByLookupKey(coPropertyId, key) {
      const [row] = await tx
        .select()
        .from(worker)
        .where(and(eq(worker.copropertyId, coPropertyId), eq(worker.documentLookupKey, key)))
        .limit(1);
      return row ? toWorker(row) : null;
    },
    async insertWorker(coPropertyId, w) {
      await tx.insert(worker).values({
        id: w.id,
        copropertyId: coPropertyId,
        documentType: w.documentType,
        documentLookupKey: w.documentLookupKey,
        documentEnc: w.documentEnc,
        documentKeyVersion: w.documentKeyVersion,
        firstName: w.firstName,
        secondName: w.secondName,
        firstSurname: w.firstSurname,
        secondSurname: w.secondSurname,
        createdAt: w.createdAt,
      });
    },
    async getWorker(coPropertyId, workerId) {
      const [row] = await tx
        .select()
        .from(worker)
        .where(and(eq(worker.copropertyId, coPropertyId), eq(worker.id, workerId)))
        .limit(1);
      return row ? toWorker(row) : null;
    },

    async insertAuthorization(coPropertyId, a) {
      await tx.insert(workerAuthorization).values({
        id: a.id,
        copropertyId: coPropertyId,
        unitId: a.unitId,
        workerId: a.workerId,
        requestedByUserId: a.requestedByUserId,
        serviceType: a.serviceType,
        validFrom: a.validFrom,
        validTo: a.validTo,
        weekdays: a.weekdays,
        windowStart: a.window.startMinute,
        windowEnd: a.window.endMinute,
        approvalMode: a.approvalMode,
        status: a.status,
        supplierId: a.supplierId,
        notes: a.notes,
        decidedBy: a.decidedBy,
        decidedAt: a.decidedAt,
        revokedBy: a.revokedBy,
        revokedAt: a.revokedAt,
        revokeReason: a.revokeReason,
        version: a.version,
        createdAt: a.createdAt,
      });
    },
    async getAuthorization(coPropertyId, authorizationId) {
      const [row] = await tx
        .select()
        .from(workerAuthorization)
        .where(and(eq(workerAuthorization.copropertyId, coPropertyId), eq(workerAuthorization.id, authorizationId)))
        .limit(1);
      return row ? toAuth(row) : null;
    },
    /** Only the status fields are written: the column grant for gestiaph_app covers exactly these. */
    async replaceAuthorization(coPropertyId, a, expectedVersion) {
      const updated = await tx
        .update(workerAuthorization)
        .set({
          status: a.status,
          decidedBy: a.decidedBy,
          decidedAt: a.decidedAt,
          revokedBy: a.revokedBy,
          revokedAt: a.revokedAt,
          revokeReason: a.revokeReason,
          version: a.version,
        })
        .where(
          and(
            eq(workerAuthorization.copropertyId, coPropertyId),
            eq(workerAuthorization.id, a.id),
            eq(workerAuthorization.version, expectedVersion),
          ),
        )
        .returning({ id: workerAuthorization.id });
      return updated.length === 1;
    },
    async listAuthorizations(coPropertyId, filter = {}) {
      const conditions = [eq(workerAuthorization.copropertyId, coPropertyId)];
      if (filter.workerId !== undefined) conditions.push(eq(workerAuthorization.workerId, filter.workerId));
      if (filter.unitIds !== undefined) conditions.push(inArray(workerAuthorization.unitId, [...filter.unitIds]));
      const rows = await tx
        .select()
        .from(workerAuthorization)
        .where(and(...conditions))
        .orderBy(asc(workerAuthorization.createdAt), asc(workerAuthorization.id));
      return rows.map(toAuth);
    },

    /** Insert only. seq comes from the identity column, so it grows in insertion order across the coproperty. */
    async appendAccessEvent(coPropertyId, e) {
      const [row] = await tx
        .insert(workerAccessEvent)
        .values({
          id: e.id,
          copropertyId: coPropertyId,
          authorizationId: e.authorizationId,
          workerId: e.workerId,
          kind: e.kind,
          reason: e.reason,
          reader: e.reader,
          clientEventId: e.clientEventId,
          recordedBy: e.recordedBy,
          occurredAt: e.occurredAt,
        })
        .returning();
      if (row === undefined) throw new Error("worker_access_event insert returned no row");
      return toEvent(row);
    },
    async findAccessEventByClientId(coPropertyId, clientEventId) {
      const [row] = await tx
        .select()
        .from(workerAccessEvent)
        .where(and(eq(workerAccessEvent.copropertyId, coPropertyId), eq(workerAccessEvent.clientEventId, clientEventId)))
        .limit(1);
      return row ? toEvent(row) : null;
    },
    async listAccessEvents(coPropertyId, authorizationId) {
      const conditions = [eq(workerAccessEvent.copropertyId, coPropertyId)];
      if (authorizationId !== undefined) conditions.push(eq(workerAccessEvent.authorizationId, authorizationId));
      const rows = await tx
        .select()
        .from(workerAccessEvent)
        .where(and(...conditions))
        .orderBy(asc(workerAccessEvent.seq));
      return rows.map(toEvent);
    },

    async getSettings(coPropertyId) {
      const [row] = await tx
        .select()
        .from(workerSettings)
        .where(eq(workerSettings.copropertyId, coPropertyId))
        .limit(1);
      if (!row) return null;
      return {
        approvalMode: row.approvalMode as ApprovalMode,
        maxValidityDays: row.maxValidityDays,
        exitGraceMinutes: row.exitGraceMinutes,
        timezone: "America/Bogota",
      };
    },
    async setSettings(coPropertyId, s) {
      await tx
        .insert(workerSettings)
        .values({
          copropertyId: coPropertyId,
          approvalMode: s.approvalMode,
          maxValidityDays: s.maxValidityDays,
          exitGraceMinutes: s.exitGraceMinutes,
          timezone: s.timezone,
        })
        .onConflictDoUpdate({
          target: workerSettings.copropertyId,
          set: {
            approvalMode: s.approvalMode,
            maxValidityDays: s.maxValidityDays,
            exitGraceMinutes: s.exitGraceMinutes,
          },
        });
    },
  };
}
