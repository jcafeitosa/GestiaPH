// M72 use cases: load under the caller's coproperty, run the pure rules at the injected clock, persist with an
// optimistic version check, and emit one domain event per fact. Pure rules live in worker-authorization-policy.ts.
// In Postgres, each use case runs in one transaction (RLS scope per transaction; access log append + event store).
// Cross-coproperty reads report not_found, never forbidden: existence is not revealed across tenants.
import { Role, hasAnyRole } from "../../auth/roles.ts";
import type { NewEvent } from "../../events/event-store.ts";
import { checkClientEventId } from "./visitor-policy.ts";
import {
  WORKER_POLICY,
  autoExitAt,
  canOperateGate,
  canRequestAuthorization,
  checkAuthorizationTransition,
  checkNoActiveAuthorization,
  checkOverride,
  checkRequestPeriod,
  checkRequestSchedule,
  checkSupplierLink,
  daysBetween,
  decideEntry,
  documentLookupKey,
  initialStatusFor,
  isInside,
  normalizeDocumentNumber,
  pickDenialReason,
  revokerRole,
  toLocal,
  type AccessKind,
  type ApprovalMode,
  type AuthorizationSnapshot,
  type AuthorizationStatus,
  type DenialReason,
  type DocumentType,
  type ReaderKind,
  type TimeWindow,
  type WorkerError,
} from "./worker-authorization-policy.ts";
import {
  authorizationApprovedEvent,
  authorizationRequestedEvent,
  authorizationRevokedEvent,
  visitDeniedEvent,
  visitEnteredEvent,
  visitExitedEvent,
} from "./worker-authorization-events.ts";
import type { SealedDocument } from "./worker-authorization-privacy.ts";
import type {
  AccessEventRecord,
  AuthorizationRecord,
  WorkerAuthorizationRepository,
  WorkerRecord,
  WorkerSettings,
} from "./worker-authorization-repository.ts";

export type ServiceError =
  | WorkerError
  | "not_found"
  | "denied"
  | "already_inside"
  | "not_inside"
  | "version_conflict"
  | "client_event_conflict"
  | "invalid_client_event_id";

export type Result<T> = { ok: true; value: T } | { ok: false; code: ServiceError; reason?: DenialReason };

/** The caller's identity. `unitLinks` is loaded from unit_membership (M1) by the caller, never taken from the body. */
export type Actor = { userId: string; roles: readonly string[]; unitLinks: readonly string[] };

export type ServiceDeps = {
  repo: WorkerAuthorizationRepository;
  clock: () => Date;
  newId: () => string;
  /** Per-coproperty HMAC pepper, from a secret store. Never kept in the database next to the keys it protects. */
  pepperFor: (coPropertyId: string) => Promise<string>;
  /** Encryption at rest for the document number (AES-256-GCM, AAD = coproperty, row, column). Keys live outside. */
  sealDocument: (coPropertyId: string, rowId: string, column: string, plaintext: string) => Promise<SealedDocument>;
  supplierLinkActive: (coPropertyId: string, supplierId: string) => Promise<boolean>;
  /** Domain events out to the event store (ADR-024). Built by worker-authorization-events.ts. */
  emit: (coPropertyId: string, event: NewEvent) => Promise<void>;
  /** Offset of the coproperty's timezone in minutes. America/Bogota is -300. */
  offsetMinutes: number;
};

export type AuthorizationInput = {
  unitId: string;
  documentType: DocumentType;
  documentNumber: string;
  firstName: string;
  secondName: string | null;
  firstSurname: string;
  secondSurname: string | null;
  serviceType: string;
  validFrom: string;
  validTo: string;
  weekdays: number;
  window: TimeWindow;
  notes: string | null;
  supplierId: string | null;
};

export type AuthorizationView = {
  id: string;
  unitId: string;
  workerId: string;
  serviceType: string;
  validFrom: string;
  validTo: string;
  weekdays: number;
  window: TimeWindow;
  approvalMode: ApprovalMode;
  status: AuthorizationStatus;
  supplierId: string | null;
};

export type CheckView = {
  workerId: string;
  /** Authorizations that allow entry now. More than one means the portería picks the unit (RN-4). */
  candidates: { authorizationId: string; unitId: string }[];
};

export type GateInput = { clientEventId: string; authorizationId: string; reader: ReaderKind };
export type GateOutcome = { kind: AccessKind; replayed: boolean; authorizationId: string };

const DEFAULT_SETTINGS = (): WorkerSettings => ({
  approvalMode: WORKER_POLICY.defaultApprovalMode,
  maxValidityDays: WORKER_POLICY.maxValidityDays,
  exitGraceMinutes: WORKER_POLICY.exitGraceMinutes,
  timezone: "America/Bogota",
});

const err = (code: ServiceError): Result<never> => ({ ok: false, code });
const ok = <T>(value: T): Result<T> => ({ ok: true, value });

const view = (a: AuthorizationRecord): AuthorizationView => ({
  id: a.id,
  unitId: a.unitId,
  workerId: a.workerId,
  serviceType: a.serviceType,
  validFrom: a.validFrom,
  validTo: a.validTo,
  weekdays: a.weekdays,
  window: { ...a.window },
  approvalMode: a.approvalMode,
  status: a.status,
  supplierId: a.supplierId,
});

const validClientEventId = (value: unknown): value is string => typeof value === "string" && checkClientEventId(value).ok;

export function createWorkerAuthorizationService(deps: ServiceDeps) {
  const { repo, clock, newId, offsetMinutes } = deps;

  async function settingsOf(coId: string): Promise<WorkerSettings> {
    return (await repo.getSettings(coId)) ?? DEFAULT_SETTINGS();
  }

  async function snapshotOf(coId: string, a: AuthorizationRecord): Promise<AuthorizationSnapshot> {
    const supplierBlocked = a.supplierId !== null && !(await deps.supplierLinkActive(coId, a.supplierId));
    return {
      status: a.status,
      validFrom: a.validFrom,
      validTo: a.validTo,
      weekdays: a.weekdays,
      window: a.window,
      supplierBlocked,
    };
  }

  async function kindsOf(coId: string, authorizationId: string): Promise<AccessKind[]> {
    return (await repo.listAccessEvents(coId, authorizationId)).map((e) => e.kind);
  }

  async function append(
    coId: string,
    a: AuthorizationRecord,
    kind: AccessKind,
    fields: {
      reason: string | null;
      reader: ReaderKind | null;
      clientEventId: string | null;
      recordedBy: string | null;
      occurredAt: Date;
    },
  ): Promise<AccessEventRecord> {
    return repo.appendAccessEvent(coId, {
      id: newId(),
      authorizationId: a.id,
      workerId: a.workerId,
      kind,
      ...fields,
    });
  }

  /** A repeated client_event_id returns the first outcome. The same id on another authorization is a conflict. */
  async function replayed(coId: string, clientEventId: string, authorizationId: string): Promise<Result<GateOutcome> | null> {
    const prior = await repo.findAccessEventByClientId(coId, clientEventId);
    if (prior === null) return null;
    if (prior.authorizationId !== authorizationId) return err("client_event_conflict");
    if (prior.kind === "denied") return { ok: false, code: "denied", reason: prior.reason as DenialReason };
    return ok({ kind: prior.kind, replayed: true, authorizationId });
  }

  /** Shared prologue of entry, exit and exception: gate role, client_event_id, replay, then the authorization. */
  async function gateAuthorization(
    coId: string,
    actor: Actor,
    input: GateInput,
  ): Promise<{ kind: "error"; result: Result<GateOutcome> } | { kind: "ok"; auth: AuthorizationRecord }> {
    const gate = canOperateGate(actor.roles);
    if (!gate.ok) return { kind: "error", result: err(gate.code) };
    if (!validClientEventId(input.clientEventId)) return { kind: "error", result: err("invalid_client_event_id") };
    const prior = await replayed(coId, input.clientEventId, input.authorizationId);
    if (prior !== null) return { kind: "error", result: prior };
    const auth = await repo.getAuthorization(coId, input.authorizationId);
    if (auth === null) return { kind: "error", result: err("not_found") };
    return { kind: "ok", auth };
  }

  return {
    /** RN-1, RN-2, RN-8, D-3. The request is accepted only with a link to the unit. */
    async requestAuthorization(coId: string, actor: Actor, input: AuthorizationInput): Promise<Result<AuthorizationView>> {
      const now = clock();
      const gate = canRequestAuthorization({ roles: actor.roles, unitLinks: actor.unitLinks, unitId: input.unitId });
      if (!gate.ok) return err(gate.code);

      const settings = await settingsOf(coId);
      const period = checkRequestPeriod(
        { validFrom: input.validFrom, validTo: input.validTo },
        now,
        offsetMinutes,
        settings.maxValidityDays,
      );
      if (!period.ok) return err(period.code);
      const schedule = checkRequestSchedule({ weekdays: input.weekdays, window: input.window });
      if (!schedule.ok) return err(schedule.code);

      const number = normalizeDocumentNumber(input.documentNumber);
      if (number === null) return err("invalid_document");

      if (input.supplierId !== null) {
        const active = await deps.supplierLinkActive(coId, input.supplierId);
        const link = checkSupplierLink(input.supplierId, active);
        if (!link.ok) return err(link.code);
      }

      const key = documentLookupKey(
        { copropertyId: coId, documentType: input.documentType, documentNumber: number },
        await deps.pepperFor(coId),
      );
      let worker: WorkerRecord | null = await repo.findWorkerByLookupKey(coId, key);
      if (worker === null) {
        const workerId = newId();
        const sealed = await deps.sealDocument(coId, workerId, "document_enc", number);
        worker = {
          id: workerId,
          documentType: input.documentType,
          documentLookupKey: key,
          documentEnc: sealed.ciphertext,
          documentKeyVersion: sealed.keyVersion,
          firstName: input.firstName,
          secondName: input.secondName,
          firstSurname: input.firstSurname,
          secondSurname: input.secondSurname,
          createdAt: now,
        };
        await repo.insertWorker(coId, worker);
      }

      const existing = await repo.listAuthorizations(coId, { workerId: worker.id, unitIds: [input.unitId] });
      const dup = checkNoActiveAuthorization(existing);
      if (!dup.ok) return err(dup.code);

      const status = initialStatusFor(settings.approvalMode);
      const auth: AuthorizationRecord = {
        id: newId(),
        unitId: input.unitId,
        workerId: worker.id,
        requestedByUserId: actor.userId,
        serviceType: input.serviceType,
        validFrom: input.validFrom,
        validTo: input.validTo,
        weekdays: input.weekdays,
        window: { ...input.window },
        approvalMode: settings.approvalMode,
        status,
        supplierId: input.supplierId,
        notes: input.notes,
        decidedBy: null,
        decidedAt: status === "approved" ? now : null,
        revokedBy: null,
        revokedAt: null,
        revokeReason: null,
        version: 1,
        createdAt: now,
      };
      await repo.insertAuthorization(coId, auth);

      const facts = { authorizationId: auth.id, workerId: worker.id, unitId: auth.unitId, occurredAt: now };
      await deps.emit(
        coId,
        authorizationRequestedEvent({
          ...facts,
          serviceType: auth.serviceType,
          validFrom: auth.validFrom,
          validTo: auth.validTo,
          approvalMode: auth.approvalMode,
          status,
          requestedByUserId: actor.userId,
        }),
      );
      if (status === "approved") {
        await deps.emit(
          coId,
          authorizationApprovedEvent({ ...facts, approvalMode: auth.approvalMode, decidedByUserId: null }),
        );
      }
      return ok(view(auth));
    },

    /** Residents see the authorizations of their own units; administration and gate staff see all of the coproperty. */
    async list(coId: string, actor: Actor): Promise<Result<readonly AuthorizationView[]>> {
      if (hasAnyRole(actor.roles, [Role.ADMIN_PH, Role.PORTERIA, Role.STAFF, Role.DIRECTOR])) {
        return ok((await repo.listAuthorizations(coId)).map(view));
      }
      if (!hasAnyRole(actor.roles, [Role.RESIDENTE, Role.COPROPIETARIO])) return err("forbidden");
      return ok((await repo.listAuthorizations(coId, { unitIds: actor.unitLinks })).map(view));
    },

    approve(coId: string, actor: Actor, authorizationId: string): Promise<Result<AuthorizationView>> {
      return decide(coId, actor, authorizationId, "approved");
    },

    reject(coId: string, actor: Actor, authorizationId: string): Promise<Result<AuthorizationView>> {
      return decide(coId, actor, authorizationId, "rejected");
    },

    /** RN-3: the resident of the unit or the administration. Effect is immediate: check() refuses at once. */
    async revoke(coId: string, actor: Actor, authorizationId: string, reason?: unknown): Promise<Result<AuthorizationView>> {
      const now = clock();
      const current = await repo.getAuthorization(coId, authorizationId);
      if (current === null) return err("not_found");
      const who = revokerRole({ roles: actor.roles, unitLinks: actor.unitLinks, unitId: current.unitId });
      if (who === null) return err("forbidden");
      const t = checkAuthorizationTransition(current.status, "revoked", who, reason);
      if (!t.ok) return err(t.code);

      const saved: AuthorizationRecord = {
        ...current,
        status: "revoked",
        revokedBy: actor.userId,
        revokedAt: now,
        revokeReason: typeof reason === "string" && reason.trim() !== "" ? reason.trim() : null,
        version: current.version + 1,
      };
      if (!(await repo.replaceAuthorization(coId, saved, current.version))) return err("version_conflict");
      await deps.emit(
        coId,
        authorizationRevokedEvent({
          authorizationId: current.id,
          workerId: current.workerId,
          unitId: current.unitId,
          occurredAt: now,
          revokedBy: who,
          revokedByUserId: actor.userId,
        }),
      );
      return ok(view(saved));
    },

    /**
     * Read-only lookup for the portería (RN-4). Records nothing. The document number is hashed here and never
     * returned. Denial reason: the most specific one across the worker's authorizations.
     */
    async check(
      coId: string,
      actor: Actor,
      doc: { documentType: DocumentType; documentNumber: string },
    ): Promise<Result<CheckView>> {
      const gate = canOperateGate(actor.roles);
      if (!gate.ok) return err(gate.code);
      const number = normalizeDocumentNumber(doc.documentNumber);
      if (number === null) return err("invalid_document");
      const key = documentLookupKey(
        { copropertyId: coId, documentType: doc.documentType, documentNumber: number },
        await deps.pepperFor(coId),
      );
      const worker = await repo.findWorkerByLookupKey(coId, key);
      if (worker === null) return { ok: false, code: "denied", reason: "not_authorized" };

      const now = clock();
      const candidates: CheckView["candidates"] = [];
      const reasons: DenialReason[] = [];
      for (const a of await repo.listAuthorizations(coId, { workerId: worker.id })) {
        const d = decideEntry(await snapshotOf(coId, a), now, offsetMinutes);
        if (d.allowed) candidates.push({ authorizationId: a.id, unitId: a.unitId });
        else reasons.push(d.reason);
      }
      if (candidates.length === 0) return { ok: false, code: "denied", reason: pickDenialReason(reasons) };
      return ok({ workerId: worker.id, candidates });
    },

    /** RN-4, RN-6. Idempotent by client_event_id. A denial is logged too (append-only). */
    async recordEntry(coId: string, actor: Actor, input: GateInput): Promise<Result<GateOutcome>> {
      const g = await gateAuthorization(coId, actor, input);
      if (g.kind === "error") return g.result;
      const { auth } = g;
      const now = clock();
      if (isInside(await kindsOf(coId, auth.id))) return err("already_inside");

      const facts = { authorizationId: auth.id, workerId: auth.workerId, unitId: auth.unitId, occurredAt: now };
      const decision = decideEntry(await snapshotOf(coId, auth), now, offsetMinutes);
      if (!decision.allowed) {
        await append(coId, auth, "denied", {
          reason: decision.reason,
          reader: input.reader,
          clientEventId: input.clientEventId,
          recordedBy: actor.userId,
          occurredAt: now,
        });
        await deps.emit(
          coId,
          visitDeniedEvent({ ...facts, reason: decision.reason, reader: input.reader, actorUserId: actor.userId }),
        );
        return { ok: false, code: "denied", reason: decision.reason };
      }

      await append(coId, auth, "entry", {
        reason: null,
        reader: input.reader,
        clientEventId: input.clientEventId,
        recordedBy: actor.userId,
        occurredAt: now,
      });
      await deps.emit(
        coId,
        visitEnteredEvent({
          ...facts,
          reader: input.reader,
          exception: false,
          denialReason: null,
          actorUserId: actor.userId,
        }),
      );
      return ok({ kind: "entry", replayed: false, authorizationId: auth.id });
    },

    async recordExit(coId: string, actor: Actor, input: GateInput): Promise<Result<GateOutcome>> {
      const g = await gateAuthorization(coId, actor, input);
      if (g.kind === "error") return g.result;
      const { auth } = g;
      const now = clock();
      if (!isInside(await kindsOf(coId, auth.id))) return err("not_inside");

      await append(coId, auth, "exit", {
        reason: "manual",
        reader: input.reader,
        clientEventId: input.clientEventId,
        recordedBy: actor.userId,
        occurredAt: now,
      });
      await deps.emit(
        coId,
        visitExitedEvent({
          authorizationId: auth.id,
          workerId: auth.workerId,
          unitId: auth.unitId,
          occurredAt: now,
          trigger: "manual",
          actorUserId: actor.userId,
        }),
      );
      return ok({ kind: "exit", replayed: false, authorizationId: auth.id });
    },

    /**
     * D-4: exception by the portería, with a reason. Only for outside_period, outside_window and expired.
     * The reason text stays in the access log; the event carries the denial code and the exception flag only.
     */
    async recordOverride(coId: string, actor: Actor, input: GateInput & { reason: unknown }): Promise<Result<GateOutcome>> {
      const g = await gateAuthorization(coId, actor, input);
      if (g.kind === "error") return g.result;
      const { auth } = g;
      const now = clock();
      if (isInside(await kindsOf(coId, auth.id))) return err("already_inside");

      const decision = decideEntry(await snapshotOf(coId, auth), now, offsetMinutes);
      const denial = decision.allowed ? null : decision.reason;
      const c = checkOverride({ roles: actor.roles, denial, reason: input.reason });
      if (!c.ok) return err(c.code);

      const facts = { authorizationId: auth.id, workerId: auth.workerId, unitId: auth.unitId, occurredAt: now };
      await append(coId, auth, "override", {
        reason: (input.reason as string).trim(),
        reader: input.reader,
        clientEventId: input.clientEventId,
        recordedBy: actor.userId,
        occurredAt: now,
      });
      await deps.emit(
        coId,
        visitEnteredEvent({
          ...facts,
          reader: input.reader,
          exception: true,
          denialReason: denial,
          actorUserId: actor.userId,
        }),
      );
      return ok({ kind: "override", replayed: false, authorizationId: auth.id });
    },

    /** RN-6, D-5: closes every open visit whose window end plus grace has passed. Run by a scheduler. */
    async closeOverdueVisits(coId: string): Promise<number> {
      const now = clock();
      const settings = await settingsOf(coId);
      const byAuth = new Map<string, AccessEventRecord[]>();
      for (const e of await repo.listAccessEvents(coId)) {
        const list = byAuth.get(e.authorizationId) ?? [];
        list.push(e);
        byAuth.set(e.authorizationId, list);
      }
      let closed = 0;
      for (const [authorizationId, list] of byAuth) {
        if (!isInside(list.map((e) => e.kind))) continue;
        const openEntry = [...list].reverse().find((e) => e.kind === "entry" || e.kind === "override");
        const auth = await repo.getAuthorization(coId, authorizationId);
        if (openEntry === undefined || auth === null) continue;
        const exitAt = autoExitAt(openEntry.occurredAt, auth.window, offsetMinutes, settings.exitGraceMinutes);
        if (now.getTime() < exitAt.getTime()) continue;
        await append(coId, auth, "exit", {
          reason: "auto_exit",
          reader: null,
          clientEventId: null,
          recordedBy: null,
          occurredAt: now,
        });
        await deps.emit(
          coId,
          visitExitedEvent({
            authorizationId: auth.id,
            workerId: auth.workerId,
            unitId: auth.unitId,
            occurredAt: now,
            trigger: "auto_exit",
            actorUserId: null,
          }),
        );
        closed += 1;
      }
      return closed;
    },
  };

  async function decide(
    coId: string,
    actor: Actor,
    authorizationId: string,
    to: "approved" | "rejected",
  ): Promise<Result<AuthorizationView>> {
    if (!hasAnyRole(actor.roles, [Role.ADMIN_PH])) return err("forbidden");
    const now = clock();
    const current = await repo.getAuthorization(coId, authorizationId);
    if (current === null) return err("not_found");
    const t = checkAuthorizationTransition(current.status, to, "admin");
    if (!t.ok) return err(t.code);
    // An authorization that already ended cannot be approved into use.
    if (to === "approved" && daysBetween(toLocal(now, offsetMinutes).dateKey, current.validTo) < 0) {
      return err("window_in_past");
    }
    const saved: AuthorizationRecord = {
      ...current,
      status: to,
      decidedBy: actor.userId,
      decidedAt: now,
      version: current.version + 1,
    };
    if (!(await repo.replaceAuthorization(coId, saved, current.version))) return err("version_conflict");
    if (to === "approved") {
      await deps.emit(
        coId,
        authorizationApprovedEvent({
          authorizationId: current.id,
          workerId: current.workerId,
          unitId: current.unitId,
          occurredAt: now,
          approvalMode: current.approvalMode,
          decidedByUserId: actor.userId,
        }),
      );
    }
    return ok(view(saved));
  }
}

export type WorkerAuthorizationService = ReturnType<typeof createWorkerAuthorizationService>;
