// Port for M72 persistence. Every method takes the coproperty id, so an implementation must scope by it
// (FORCE RLS in Postgres). The in-memory adapter below backs the unit tests until the migration exists.
// Append-only: the access log has no update or delete, and the port exposes none.
import type {
  AccessKind,
  ApprovalMode,
  AuthorizationStatus,
  DocumentType,
  ReaderKind,
  TimeWindow,
} from "./worker-authorization-policy.ts";

export type WorkerRecord = {
  id: string;
  documentType: DocumentType;
  /** HMAC of the normalized number (see documentLookupKey). Unique per coproperty. */
  documentLookupKey: string;
  /** Sealed document number. The port never sees a clear number after the service seals it. */
  documentEnc: string;
  /** Master key id that sealed documentEnc (rotation). Same id as the prefix of documentEnc. */
  keyId: string;
  firstName: string;
  secondName: string | null;
  firstSurname: string;
  secondSurname: string | null;
  createdAt: Date;
};

export type AuthorizationRecord = {
  id: string;
  unitId: string;
  workerId: string;
  requestedByUserId: string;
  serviceType: string;
  validFrom: string;
  validTo: string;
  weekdays: number;
  window: TimeWindow;
  approvalMode: ApprovalMode;
  status: AuthorizationStatus;
  supplierId: string | null;
  notes: string | null;
  decidedBy: string | null;
  decidedAt: Date | null;
  revokedBy: string | null;
  revokedAt: Date | null;
  revokeReason: string | null;
  /** Optimistic concurrency for status changes. */
  version: number;
  createdAt: Date;
};

export type AccessEventRecord = {
  /** Assigned by the repository, per coproperty, in insertion order. */
  seq: number;
  id: string;
  authorizationId: string;
  workerId: string;
  kind: AccessKind;
  /** Denial code, exception reason text, or exit trigger ("manual" | "auto_exit"). */
  reason: string | null;
  reader: ReaderKind | null;
  /** Unique per coproperty when present (offline idempotency). */
  clientEventId: string | null;
  recordedBy: string | null;
  occurredAt: Date;
};

export type WorkerSettings = {
  approvalMode: ApprovalMode;
  maxValidityDays: number;
  exitGraceMinutes: number;
  timezone: "America/Bogota";
};

export interface WorkerAuthorizationRepository {
  findWorkerByLookupKey(coPropertyId: string, key: string): Promise<WorkerRecord | null>;
  /** Rejects a second worker with the same lookup key inside one coproperty (unique index). */
  insertWorker(coPropertyId: string, worker: WorkerRecord): Promise<void>;
  getWorker(coPropertyId: string, workerId: string): Promise<WorkerRecord | null>;

  insertAuthorization(coPropertyId: string, auth: AuthorizationRecord): Promise<void>;
  getAuthorization(coPropertyId: string, authorizationId: string): Promise<AuthorizationRecord | null>;
  /** Stores `auth` only if the stored version equals `expectedVersion`. */
  replaceAuthorization(coPropertyId: string, auth: AuthorizationRecord, expectedVersion: number): Promise<boolean>;
  listAuthorizations(
    coPropertyId: string,
    filter?: { workerId?: string; unitIds?: readonly string[] },
  ): Promise<readonly AuthorizationRecord[]>;

  /** Append-only. Rejects a duplicate client_event_id inside one coproperty. */
  appendAccessEvent(coPropertyId: string, event: Omit<AccessEventRecord, "seq">): Promise<AccessEventRecord>;
  findAccessEventByClientId(coPropertyId: string, clientEventId: string): Promise<AccessEventRecord | null>;
  /** Ordered by seq. Without a filter, every event of the coproperty. */
  listAccessEvents(coPropertyId: string, authorizationId?: string): Promise<readonly AccessEventRecord[]>;

  getSettings(coPropertyId: string): Promise<WorkerSettings | null>;
  setSettings(coPropertyId: string, settings: WorkerSettings): Promise<void>;
}

const clone = <T>(v: T): T => structuredClone(v);

export function createInMemoryWorkerAuthorizationRepository(): WorkerAuthorizationRepository {
  const workers = new Map<string, Map<string, WorkerRecord>>();
  const auths = new Map<string, Map<string, AuthorizationRecord>>();
  const events = new Map<string, AccessEventRecord[]>();
  const settings = new Map<string, WorkerSettings>();

  const bucket = <T>(store: Map<string, Map<string, T>>, coId: string): Map<string, T> => {
    const m = store.get(coId) ?? new Map<string, T>();
    store.set(coId, m);
    return m;
  };
  const eventsOf = (coId: string): AccessEventRecord[] => {
    const list = events.get(coId) ?? [];
    events.set(coId, list);
    return list;
  };

  return {
    async findWorkerByLookupKey(coId, key) {
      const found = [...bucket(workers, coId).values()].find((w) => w.documentLookupKey === key);
      return found ? clone(found) : null;
    },
    async insertWorker(coId, worker) {
      const m = bucket(workers, coId);
      if (m.has(worker.id) || [...m.values()].some((w) => w.documentLookupKey === worker.documentLookupKey)) {
        throw new Error("worker already exists in this coproperty");
      }
      m.set(worker.id, clone(worker));
    },
    async getWorker(coId, workerId) {
      const w = bucket(workers, coId).get(workerId);
      return w ? clone(w) : null;
    },

    async insertAuthorization(coId, auth) {
      const m = bucket(auths, coId);
      if (m.has(auth.id)) throw new Error("authorization id already exists");
      m.set(auth.id, clone(auth));
    },
    async getAuthorization(coId, authorizationId) {
      const a = bucket(auths, coId).get(authorizationId);
      return a ? clone(a) : null;
    },
    async replaceAuthorization(coId, auth, expectedVersion) {
      const m = bucket(auths, coId);
      const current = m.get(auth.id);
      if (!current || current.version !== expectedVersion) return false;
      m.set(auth.id, clone(auth));
      return true;
    },
    async listAuthorizations(coId, filter = {}) {
      return [...bucket(auths, coId).values()]
        .filter((a) => filter.workerId === undefined || a.workerId === filter.workerId)
        .filter((a) => filter.unitIds === undefined || filter.unitIds.includes(a.unitId))
        .map(clone);
    },

    async appendAccessEvent(coId, event) {
      const list = eventsOf(coId);
      if (event.clientEventId !== null && list.some((e) => e.clientEventId === event.clientEventId)) {
        throw new Error("client_event_id already used in this coproperty");
      }
      const stored: AccessEventRecord = Object.freeze({ ...clone(event), seq: list.length + 1 });
      list.push(stored);
      return clone(stored);
    },
    async findAccessEventByClientId(coId, clientEventId) {
      const e = eventsOf(coId).find((x) => x.clientEventId === clientEventId);
      return e ? clone(e) : null;
    },
    async listAccessEvents(coId, authorizationId) {
      return eventsOf(coId)
        .filter((e) => authorizationId === undefined || e.authorizationId === authorizationId)
        .map(clone);
    },

    async getSettings(coId) {
      const s = settings.get(coId);
      return s ? clone(s) : null;
    },
    async setSettings(coId, s) {
      settings.set(coId, clone(s));
    },
  };
}
