// M39 domain rules for turno (shift), puesto (post), politica (policy), excepcion and overtime pre-approval.
// Pure functions, no I/O: every rule is tested without a database, like rules.ts.
//
// SCHEMA GAP (#551/#552, F1 serial schema — this file must not invent it): no tables exist yet for these concepts,
// so no route persists them. The tables F1 must land (coproperty_id on every row, RLS TO gestiaph_app, composite
// tenant FKs, same conventions as time_entries):
//   attendance_policies    (id, coproperty_id, rule_pack_id, geo_enabled, biometric_enabled,
//                           early_tolerance_minutes, late_tolerance_minutes)
//   attendance_posts       (id, coproperty_id, code, name, active; unique per coproperty on code)
//   attendance_shifts      (id, coproperty_id, post_id -> attendance_posts, staff_member_id -> staff_members,
//                           starts_at, ends_at, status draft|published|cancelled)
//   attendance_exceptions  (id, coproperty_id, staff_member_id, time_entry_id nullable -> time_entries,
//                           type, status requested|approved|rejected, requested_by, approved_by nullable)
//   overtime_pre_approvals (id, coproperty_id, staff_member_id, requested_by, requested_by_roles jsonb,
//                           approved_by nullable, date, minutes_requested, status
//                           pending|approved|rejected|cancelled)
// Wire contracts for all of them already exist in @gestiaph/contracts/attendance.
import {
  OVERTIME_PRE_APPROVAL_DECIDED_EVENT,
  attendanceExceptionTypeValues,
  type AttendanceExceptionStatus,
  type AttendanceExceptionType,
  type AttendanceShiftStatus,
  type OvertimePreApprovalDecidedPayload,
  type OvertimePreApprovalStatus,
} from "@gestiaph/contracts/attendance";
import { Role, hasAnyRole, type RoleId } from "../../auth/roles.ts";
import type { RuleError, RuleResult } from "./rules.ts";

// ---- Puesto (post) ----

export interface AttendancePost {
  id: string;
  copropertyId: string;
  code: string;
  name: string;
  active: boolean;
}

const POST_CODE_PATTERN = /^[A-Za-z0-9_-]+$/;

export function validateAttendancePost(post: AttendancePost): RuleResult {
  const code = post.code.trim();
  const name = post.name.trim();
  if (
    post.id.length === 0 ||
    post.copropertyId.length === 0 ||
    code.length === 0 ||
    code.length > 40 ||
    !POST_CODE_PATTERN.test(code) ||
    name.length === 0 ||
    name.length > 120
  ) {
    return { ok: false, error: { error: "invalid_attendance_post" } };
  }
  return { ok: true };
}

// ---- Politica (policy) ----

export interface AttendancePolicy {
  copropertyId: string;
  rulePackId: string;
  geoEnabled: boolean;
  biometricEnabled: boolean;
  earlyToleranceMinutes: number;
  lateToleranceMinutes: number;
}

function isToleranceMinutes(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && 240 >= value;
}

export function validateAttendancePolicy(policy: AttendancePolicy): RuleResult {
  const rulePackId = policy.rulePackId.trim();
  if (
    policy.copropertyId.length === 0 ||
    rulePackId.length === 0 ||
    rulePackId.length > 80 ||
    typeof policy.geoEnabled !== "boolean" ||
    typeof policy.biometricEnabled !== "boolean" ||
    !isToleranceMinutes(policy.earlyToleranceMinutes) ||
    !isToleranceMinutes(policy.lateToleranceMinutes)
  ) {
    return { ok: false, error: { error: "invalid_attendance_policy" } };
  }
  return { ok: true };
}

// ---- Turno (shift) ----

export interface AttendanceShift {
  id: string;
  copropertyId: string;
  postId: string | null;
  staffMemberId: string | null;
  startsAt: Date;
  endsAt: Date;
  status: AttendanceShiftStatus;
}

const MAX_SHIFT_MS = 24 * 60 * 60_000;

export function validateAttendanceShift(shift: AttendanceShift): RuleResult {
  const starts = shift.startsAt.getTime();
  const ends = shift.endsAt.getTime();
  if (
    shift.id.length === 0 ||
    shift.copropertyId.length === 0 ||
    !Number.isFinite(starts) ||
    !Number.isFinite(ends) ||
    starts >= ends ||
    ends - starts > MAX_SHIFT_MS
  ) {
    return { ok: false, error: { error: "invalid_shift" } };
  }
  return { ok: true };
}

/**
 * App marking is tied to a published shift (spec: turno activo, configurable tolerance). A draft or cancelled
 * shift is not in force; a mark outside the shift window plus the policy tolerances is refused.
 */
export function checkMarkAgainstShift(at: Date, shift: AttendanceShift, policy: AttendancePolicy): RuleResult {
  const valid = validateAttendanceShift(shift);
  if (!valid.ok) return valid;
  if (shift.status !== "published") return { ok: false, error: { error: "invalid_shift" } };
  const windowStart = shift.startsAt.getTime() - policy.earlyToleranceMinutes * 60_000;
  const windowEnd = shift.endsAt.getTime() + policy.lateToleranceMinutes * 60_000;
  const markedAt = at.getTime();
  if (windowStart > markedAt || markedAt > windowEnd) {
    return { ok: false, error: { error: "outside_shift_window" } };
  }
  return { ok: true };
}

// ---- Approval separation (C-16) ----
// No dedicated asistencia role exists in roles.ts; approval belongs to the conjunto admin or the security
// supervisor (M39 personas: administrador PH and supervisor de area approve exceptions and overtime).

export interface ApprovalActor {
  userId: string;
  roles: readonly string[];
}

export const ATTENDANCE_APPROVER_ROLES: readonly RoleId[] = [Role.ADMIN_PH, Role.SUPERVISOR_SEGURIDAD];

// ---- Excepcion (attendance exception) ----

export interface AttendanceException {
  id: string;
  copropertyId: string;
  staffMemberId: string;
  timeEntryId: string | null;
  type: AttendanceExceptionType;
  status: AttendanceExceptionStatus;
  requestedBy: string;
  approvedBy: string | null;
}

export type ExceptionDecisionResult =
  | { ok: true; value: AttendanceException }
  | { ok: false; error: RuleError };

export function validateAttendanceException(exception: AttendanceException): RuleResult {
  let typeKnown = false;
  for (const type of attendanceExceptionTypeValues) {
    if (type === exception.type) typeKnown = true;
  }
  const decided = exception.status === "approved" || exception.status === "rejected";
  if (
    exception.id.length === 0 ||
    exception.copropertyId.length === 0 ||
    exception.staffMemberId.length === 0 ||
    exception.requestedBy.length === 0 ||
    !typeKnown ||
    (exception.status === "requested" && exception.approvedBy !== null) ||
    (decided && (exception.approvedBy === null || exception.approvedBy.length === 0 || exception.approvedBy === exception.requestedBy))
  ) {
    return { ok: false, error: { error: "invalid_attendance_exception" } };
  }
  return { ok: true };
}

/** A supervisor or the conjunto admin decides someone else's exception; never their own, and never as plain staff. */
export function decideAttendanceException(
  exception: AttendanceException,
  actor: ApprovalActor,
  decision: "approve" | "reject",
): ExceptionDecisionResult {
  if (exception.status !== "requested") return { ok: false, error: { error: "approval_not_pending" } };
  if (actor.userId === exception.requestedBy) return { ok: false, error: { error: "self_approval_forbidden" } };
  if (!hasAnyRole(actor.roles, ATTENDANCE_APPROVER_ROLES)) {
    return { ok: false, error: { error: "approver_role_required" } };
  }
  return {
    ok: true,
    value: { ...exception, status: decision === "approve" ? "approved" : "rejected", approvedBy: actor.userId },
  };
}

// ---- Overtime pre-approval (#552 approver != requester, #553 distinct role) ----

export interface OvertimePreApproval {
  id: string;
  copropertyId: string;
  staffMemberId: string;
  requestedBy: string;
  requestedByRoles: readonly string[];
  approvedBy: string | null;
  date: string;
  minutesRequested: number;
  status: OvertimePreApprovalStatus;
}

export type OvertimeRequestResult =
  | { ok: true; value: OvertimePreApproval }
  | { ok: false; error: RuleError };

export function isValidIsoDate(value: string): boolean {
  const parts = value.split("-");
  if (parts.length !== 3) return false;
  for (const part of parts) {
    if (!/^[0-9]+$/.test(part)) return false;
  }
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

/** The requester is the caller, snapshot with their roles; the client never names who requested. */
export function createOvertimePreApprovalRequest(
  input: { id: string; copropertyId: string; staffMemberId: string; date: string; minutesRequested: number },
  requester: ApprovalActor,
): OvertimeRequestResult {
  if (
    input.id.length === 0 ||
    input.copropertyId.length === 0 ||
    input.staffMemberId.length === 0 ||
    requester.userId.length === 0 ||
    !Number.isInteger(input.minutesRequested) ||
    1 > input.minutesRequested ||
    input.minutesRequested > 1440 ||
    !isValidIsoDate(input.date)
  ) {
    return { ok: false, error: { error: "invalid_overtime_request" } };
  }
  return {
    ok: true,
    value: {
      id: input.id,
      copropertyId: input.copropertyId,
      staffMemberId: input.staffMemberId,
      requestedBy: requester.userId,
      requestedByRoles: [...requester.roles],
      approvedBy: null,
      date: input.date,
      minutesRequested: input.minutesRequested,
      status: "pending",
    },
  };
}

function hasDistinctApproverRole(actorRoles: readonly string[], requestedByRoles: readonly string[]): boolean {
  for (const role of ATTENDANCE_APPROVER_ROLES) {
    if (actorRoles.includes(role) && !requestedByRoles.includes(role)) return true;
  }
  return false;
}

/**
 * C-16, both halves: the approver is a different person than the requester (#552), holds an approver role, and
 * approves from a role distinct from the role the registrant acted with (#553). A second admin cannot approve an
 * admin's own request; an admin can approve what plain staff registered.
 */
export function decideOvertimePreApproval(
  request: OvertimePreApproval,
  actor: ApprovalActor,
  decision: "approve" | "reject",
): OvertimeRequestResult {
  if (request.status !== "pending") return { ok: false, error: { error: "approval_not_pending" } };
  if (actor.userId === request.requestedBy) return { ok: false, error: { error: "self_approval_forbidden" } };
  if (!hasAnyRole(actor.roles, ATTENDANCE_APPROVER_ROLES)) {
    return { ok: false, error: { error: "approver_role_required" } };
  }
  if (!hasDistinctApproverRole(actor.roles, request.requestedByRoles)) {
    return { ok: false, error: { error: "distinct_role_required" } };
  }
  return {
    ok: true,
    value: { ...request, status: decision === "approve" ? "approved" : "rejected", approvedBy: actor.userId },
  };
}

/** The event the deciding transaction appends beside the status change (#360 pattern: same tx, via appendEvents). */
export function buildOvertimePreApprovalDecidedEvent(decided: OvertimePreApproval): {
  type: typeof OVERTIME_PRE_APPROVAL_DECIDED_EVENT;
  payload: OvertimePreApprovalDecidedPayload;
} {
  if (decided.status !== "approved" && decided.status !== "rejected") {
    throw new Error("overtime pre-approval decided event requires a decided request");
  }
  if (decided.approvedBy === null) throw new Error("overtime pre-approval decided event requires approvedBy");
  return {
    type: OVERTIME_PRE_APPROVAL_DECIDED_EVENT,
    payload: {
      overtimePreApprovalId: decided.id,
      staffMemberId: decided.staffMemberId,
      requestedBy: decided.requestedBy,
      approvedBy: decided.approvedBy,
      decision: decided.status,
      date: decided.date,
      minutesRequested: decided.minutesRequested,
    },
  };
}