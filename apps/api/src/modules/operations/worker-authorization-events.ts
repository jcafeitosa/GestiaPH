// M72 event payloads (ADR-024 event store, type pattern `<context>.<aggregate>.<fact>.v<n>`).
// Each builder lists its keys explicitly: a key is added here as a privacy decision, never by spreading an object.
// Payloads never carry the document number (clear or sealed), the lookup key, names, blood type (RH) or biometrics.
// The exception reason text stays in the access log, not in the event (it is free text).
import type { NewEvent } from "../../events/event-store.ts";
import type { ApprovalMode, AuthorizationStatus, DenialReason, ReaderKind } from "./worker-authorization-policy.ts";

export const WORKER_EVENT_TYPES = {
  requested: "access.worker_authorization.requested.v1",
  approved: "access.worker_authorization.approved.v1",
  revoked: "access.worker_authorization.revoked.v1",
  entered: "access.worker_visit.entered.v1",
  exited: "access.worker_visit.exited.v1",
  denied: "access.worker_visit.denied.v1",
} as const;

type Common = {
  authorizationId: string;
  workerId: string;
  unitId: string;
  occurredAt: Date;
};

const base = (c: Common) => ({
  authorizationId: c.authorizationId,
  workerId: c.workerId,
  unitId: c.unitId,
  occurredAt: c.occurredAt.toISOString(),
});

export function authorizationRequestedEvent(
  c: Common & {
    serviceType: string;
    validFrom: string;
    validTo: string;
    approvalMode: ApprovalMode;
    status: AuthorizationStatus;
    requestedByUserId: string;
  },
): NewEvent {
  return {
    type: WORKER_EVENT_TYPES.requested,
    actorUserId: c.requestedByUserId,
    payload: {
      ...base(c),
      serviceType: c.serviceType,
      validFrom: c.validFrom,
      validTo: c.validTo,
      approvalMode: c.approvalMode,
      status: c.status,
    },
  };
}

export function authorizationApprovedEvent(c: Common & { approvalMode: ApprovalMode; decidedByUserId: string | null }): NewEvent {
  return {
    type: WORKER_EVENT_TYPES.approved,
    actorUserId: c.decidedByUserId,
    payload: { ...base(c), approvalMode: c.approvalMode },
  };
}

export function authorizationRevokedEvent(c: Common & { revokedBy: "admin" | "resident"; revokedByUserId: string }): NewEvent {
  return {
    type: WORKER_EVENT_TYPES.revoked,
    actorUserId: c.revokedByUserId,
    payload: { ...base(c), revokedBy: c.revokedBy },
  };
}

export function visitEnteredEvent(
  c: Common & { reader: ReaderKind | null; exception: boolean; denialReason: DenialReason | null; actorUserId: string | null },
): NewEvent {
  return {
    type: WORKER_EVENT_TYPES.entered,
    actorUserId: c.actorUserId,
    payload: { ...base(c), reader: c.reader, exception: c.exception, denialReason: c.denialReason },
  };
}

export function visitExitedEvent(c: Common & { trigger: "manual" | "auto_exit"; actorUserId: string | null }): NewEvent {
  return {
    type: WORKER_EVENT_TYPES.exited,
    actorUserId: c.actorUserId,
    payload: { ...base(c), trigger: c.trigger },
  };
}

export function visitDeniedEvent(c: Common & { reason: DenialReason; reader: ReaderKind | null; actorUserId: string | null }): NewEvent {
  return {
    type: WORKER_EVENT_TYPES.denied,
    actorUserId: c.actorUserId,
    payload: { ...base(c), reason: c.reason, reader: c.reader },
  };
}
