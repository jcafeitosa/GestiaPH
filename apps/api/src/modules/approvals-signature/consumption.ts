// M36 single-use approval consumption ("acta") — pure domain core (no I/O).
// CEO decision (2026-12-10): every approval is bound to (subject_type, subject_id) and can be
// CONSUMED exactly once, by the act it authorizes. An approval cannot serve another act.
// This file holds only pure validations; persistence sits behind ApprovalConsumptionStore.

import type { DbTx } from "../../tenant/rls.ts";
import { type ApprovalStatus, DomainError } from "./domain.ts";

/** Open subject type (e.g. document_asset, asset, insurance_policy, payment_intent). */
export const SUBJECT_TYPE_PATTERN = /^[a-z][a-z_]*$/;

export type SubjectRef = {
  subjectType: string;
  subjectId: string;
};

/**
 * Validates the subject reference of an approval. Throws `invalid_subject` when subjectType does not
 * match SUBJECT_TYPE_PATTERN, or when subjectId is not a string, is empty, or is whitespace-only.
 */
export function assertSubjectRef(ref: SubjectRef): void {
  if (typeof ref.subjectType !== "string" || !SUBJECT_TYPE_PATTERN.test(ref.subjectType)) {
    throw new DomainError("invalid_subject", "Invalid subject type");
  }
  if (typeof ref.subjectId !== "string" || ref.subjectId.trim() === "") {
    throw new DomainError("invalid_subject", "Invalid subject id");
  }
}

/** Approval as read for the consumption decision. `consumedAt` null means not yet consumed. */
export type ApprovalForConsumption = {
  id: string;
  copropertyId: string;
  status: ApprovalStatus;
  subjectType: string;
  subjectId: string;
  consumedAt: Date | null;
};

export type ConsumeApprovalInput = {
  approvalId: string;
  copropertyId: string;
  subjectType: string;
  subjectId: string;
  consumedBy: string;
};

/**
 * Decides whether the approval can be consumed by the act described in `input`. Checks, in order:
 * 1. `approval_not_found`: approval missing OR from another copropiedad (never reveals cross-tenant existence);
 * 2. `approval_not_approved`: status is not approved;
 * 3. `approval_subject_mismatch`: subjectType or subjectId differ from the act;
 * 4. `approval_already_consumed`: consumedAt is set.
 * Does not mutate the input. Returns void when consumable.
 */
export function assertApprovalConsumable(approval: ApprovalForConsumption | null, input: ConsumeApprovalInput): void {
  if (approval === null || approval.copropertyId !== input.copropertyId) {
    throw new DomainError("approval_not_found", "Approval not found");
  }
  if (approval.status !== "approved") {
    throw new DomainError("approval_not_approved", "Approval is not approved");
  }
  if (approval.subjectType !== input.subjectType || approval.subjectId !== input.subjectId) {
    throw new DomainError("approval_subject_mismatch", "Approval does not match this act");
  }
  if (approval.consumedAt !== null) {
    throw new DomainError("approval_already_consumed", "Approval was already consumed");
  }
}

/**
 * Persistence port for consumption. Planned Postgres implementation: table approval_consumption with
 * UNIQUE(approval_id), written in the SAME transaction (tx) as the act it authorizes. Concurrent
 * consumers then hit a unique violation, which the implementation maps to `approval_already_consumed`.
 */
export interface ApprovalConsumptionStore {
  consumeApproval(tx: DbTx, input: ConsumeApprovalInput): Promise<{ approvalId: string; consumedAt: Date }>;
}
