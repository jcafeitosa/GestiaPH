// M39 attendance. Time entries (capacidad 1) plus turno/puesto/politica/excepcion (#551) and overtime
// pre-approval (#552/#553). Every call runs in withTenantContext, so RLS limits rows to the caller's
// coproperty. The time-entry write uses an advisory lock so two taps cannot both read the same last kind;
// the server clock sets occurred_at (RN-1). Decisions lock their row (FOR UPDATE) and re-run the pure
// domain rule before writing, so self-approval and same-role approval are refused end to end.
import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import {
  TIME_ENTRY_RECORDED_EVENT,
  OVERTIME_PRE_APPROVAL_DECIDED_EVENT,
  type AttendanceExceptionDto,
  type AttendancePolicyDto,
  type AttendancePostDto,
  type AttendanceShiftDto,
  type AttendanceSource,
  type CreateAttendanceExceptionBody,
  type CreateAttendancePostBody,
  type CreateAttendanceShiftBody,
  type CreateTimeEntryBody,
  type OvertimePreApprovalDto,
  type TimeEntryDto,
  type TimeEntryRecordedPayload,
  type UpdateAttendanceShiftBody,
  type UpsertAttendancePolicyBody,
} from "@gestiaph/contracts/attendance";
import {
  attendanceExceptions,
  attendancePolicies,
  attendancePosts,
  attendanceShifts,
  overtimePreApprovals,
  staffMembers,
  timeEntries,
} from "../../db/schema.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { appendEvents, currentStreamVersion } from "../../events/event-store.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import { lockCopropertyRow } from "../../tenant/row-lock.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { tenantErrors } from "../../tenant/errors.ts";
import { hasAnyRole, Role } from "../../auth/roles.ts";
import {
  buildOvertimePreApprovalDecidedEvent,
  createOvertimePreApprovalRequest,
  decideAttendanceException,
  decideOvertimePreApproval,
  validateAttendanceException,
  validateAttendancePolicy,
  validateAttendancePost,
  validateAttendanceShift,
  type AttendanceException,
  type AttendancePolicy,
  type AttendanceShift,
  type OvertimePreApproval,
} from "./domain.ts";
import type { RuleError } from "./rules.ts";
import { nextKindFor, parseEmployment } from "./rules.ts";

export type AttendanceErrorKey = Extract<
  keyof typeof tenantErrors,
  | "staffMemberNotFound"
  | "staffMemberInactive"
  | "humanOnlyAction"
  | "attendancePolicyNotFound"
  | "attendancePostNotFound"
  | "attendanceShiftNotFound"
  | "attendanceExceptionNotFound"
  | "overtimePreApprovalNotFound"
  | "timeEntryNotFound"
  | "invalidAttendanceRequest"
  | "invalidShift"
  | "outsideShiftWindow"
  | "invalidAttendanceTransition"
  | "selfApprovalForbidden"
  | "approverRoleRequired"
  | "distinctRoleRequired"
  | "approvalNotPending"
  | "duplicateRecord"
>;

export class AttendanceDomainError extends Error {
  constructor(readonly key: AttendanceErrorKey) {
    super(`attendance domain refusal: ${key}`);
    this.name = "AttendanceDomainError";
  }
}

/** Maps a pure-rule refusal to the HTTP error key. Unknown refusals fail closed as a validation error. */
function ruleErrorKey(error: RuleError): AttendanceErrorKey {
  switch (error.error) {
    case "invalid_shift":
      return "invalidShift";
    case "outside_shift_window":
      return "outsideShiftWindow";
    case "self_approval_forbidden":
      return "selfApprovalForbidden";
    case "approver_role_required":
      return "approverRoleRequired";
    case "distinct_role_required":
      return "distinctRoleRequired";
    case "approval_not_pending":
      return "approvalNotPending";
    default:
      return "invalidAttendanceRequest";
  }
}

type TimeEntryRow = typeof timeEntries.$inferSelect;

export function toTimeEntryDto(row: TimeEntryRow): TimeEntryDto {
  return {
    id: row.id,
    coproperty_id: row.copropertyId,
    staff_member_id: row.staffMemberId,
    kind: row.kind as TimeEntryDto["kind"],
    occurred_at: row.occurredAt.toISOString(),
    source: row.source as AttendanceSource,
    device_id: row.deviceId,
    vendor_event_id: row.vendorEventId,
    correction_of: row.correctionOf,
    country_code: row.countryCode,
  };
}

/** Records the caller's own entry or exit. The kind is decided here, never by the client. */
export function recordTimeEntry(ctx: TenantContext, body: CreateTimeEntryBody): Promise<TimeEntryDto> {
  return withTenantContext(ctx, async (tx) => {
    // Serialize concurrent marks for the same person. staff_members is not updatable by the app role (least privilege: only
    // SELECT and INSERT there), so there is no per-person row to lock: the lock is on the tenant's coproperties row, which
    // serializes the marks of the whole coproperty. The transaction is short (one read, one insert), so the wait is brief.
    // Not an advisory lock: its key would be readable and takeable by any tenant session (#286).
    await lockCopropertyRow(tx, ctx.copropertyId);
    const [member] = await tx
      .select()
      .from(staffMembers)
      .where(and(eq(staffMembers.copropertyId, ctx.copropertyId), eq(staffMembers.userId, ctx.userId)));
    if (!member) throw new AttendanceDomainError("staffMemberNotFound");
    if (!member.active) throw new AttendanceDomainError("staffMemberInactive");
    const employment = parseEmployment(member.employment);
    if (!employment?.isHuman) throw new AttendanceDomainError("humanOnlyAction");

    const [last] = await tx
      .select({ kind: timeEntries.kind })
      .from(timeEntries)
      .where(and(eq(timeEntries.copropertyId, ctx.copropertyId), eq(timeEntries.staffMemberId, member.id)))
      .orderBy(desc(timeEntries.occurredAt))
      .limit(1);
    const next = nextKindFor((last?.kind as "entry" | "exit" | undefined) ?? null);
    if (!next.ok || next.value === undefined) throw new AttendanceDomainError("humanOnlyAction");

    const [row] = await tx
      .insert(timeEntries)
      .values({
        copropertyId: ctx.copropertyId,
        staffMemberId: member.id,
        kind: next.value,
        source: body.source,
        deviceId: body.device_id ?? null,
        countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
      })
      .returning();
    if (!row) throw new Error("time entry insert returned no row");
    // #360: the mutation and its domain event commit in this same transaction, on the staff stream
    // workforce already uses for assignment changes (staff:ID).
    const streamId = `staff:${member.id}`;
    const payload: TimeEntryRecordedPayload = {
      timeEntryId: row.id,
      staffMemberId: member.id,
      kind: row.kind as TimeEntryDto["kind"],
      source: row.source as AttendanceSource,
      occurredAt: row.occurredAt.toISOString(),
    };
    await appendEvents(tx, {
      copropertyId: ctx.copropertyId,
      countryCode: row.countryCode,
      streamId,
      expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
      events: [{ type: TIME_ENTRY_RECORDED_EVENT, payload, actorUserId: ctx.userId, correlationId: randomUUID() }],
    });
    return toTimeEntryDto(row);
  });
}

/** The caller's own entries, newest first. Other people's entries are hidden by RLS and by the staff filter. */
export function listOwnTimeEntries(ctx: TenantContext): Promise<TimeEntryDto[]> {
  return withTenantContext(ctx, async (tx) => {
    const [member] = await tx
      .select({ id: staffMembers.id })
      .from(staffMembers)
      .where(and(eq(staffMembers.copropertyId, ctx.copropertyId), eq(staffMembers.userId, ctx.userId)));
    if (!member) return [];
    const rows = await tx
      .select()
      .from(timeEntries)
      .where(and(eq(timeEntries.copropertyId, ctx.copropertyId), eq(timeEntries.staffMemberId, member.id)))
      .orderBy(desc(timeEntries.occurredAt))
      .limit(100);
    return rows.map(toTimeEntryDto);
  });
}

// ---- Puesto, politica, turno, excepcion (#551) ----

type PolicyRow = typeof attendancePolicies.$inferSelect;
type PostRow = typeof attendancePosts.$inferSelect;
type ShiftRow = typeof attendanceShifts.$inferSelect;
type ExceptionRow = typeof attendanceExceptions.$inferSelect;
type OvertimeRow = typeof overtimePreApprovals.$inferSelect;

function toPolicyDto(row: PolicyRow): AttendancePolicyDto {
  return {
    id: row.id,
    coproperty_id: row.copropertyId,
    rule_pack_id: row.rulePackId,
    geo_enabled: row.geoEnabled,
    biometric_enabled: row.biometricEnabled,
    early_tolerance_minutes: row.earlyToleranceMinutes,
    late_tolerance_minutes: row.lateToleranceMinutes,
  };
}

function toPostDto(row: PostRow): AttendancePostDto {
  return { id: row.id, coproperty_id: row.copropertyId, code: row.code, name: row.name, active: row.active };
}

function toShiftDto(row: ShiftRow): AttendanceShiftDto {
  return {
    id: row.id,
    coproperty_id: row.copropertyId,
    post_id: row.postId,
    staff_member_id: row.staffMemberId,
    starts_at: row.startsAt.toISOString(),
    ends_at: row.endsAt.toISOString(),
    status: row.status as AttendanceShiftDto["status"],
  };
}

function toExceptionDto(row: ExceptionRow): AttendanceExceptionDto {
  return {
    id: row.id,
    coproperty_id: row.copropertyId,
    staff_member_id: row.staffMemberId,
    time_entry_id: row.timeEntryId,
    type: row.type as AttendanceExceptionDto["type"],
    status: row.status as AttendanceExceptionDto["status"],
    requested_by: row.requestedBy,
    approved_by: row.approvedBy,
  };
}

function toOvertimeDto(row: OvertimeRow): OvertimePreApprovalDto {
  return {
    id: row.id,
    coproperty_id: row.copropertyId,
    staff_member_id: row.staffMemberId,
    requested_by: row.requestedBy,
    requested_by_roles: row.requestedByRoles,
    approved_by: row.approvedBy,
    date: row.date,
    minutes_requested: row.minutesRequested,
    status: row.status as OvertimePreApprovalDto["status"],
  };
}

/** One policy per coproperty: the first write creates it, later writes replace the settings. */
export function upsertAttendancePolicy(
  ctx: TenantContext,
  body: UpsertAttendancePolicyBody,
): Promise<AttendancePolicyDto> {
  return withTenantContext(ctx, async (tx) => {
    const policy: AttendancePolicy = {
      copropertyId: ctx.copropertyId,
      rulePackId: body.rule_pack_id,
      geoEnabled: body.geo_enabled,
      biometricEnabled: body.biometric_enabled,
      earlyToleranceMinutes: body.early_tolerance_minutes,
      lateToleranceMinutes: body.late_tolerance_minutes,
    };
    const valid = validateAttendancePolicy(policy);
    if (!valid.ok) throw new AttendanceDomainError(ruleErrorKey(valid.error));
    const [row] = await tx
      .insert(attendancePolicies)
      .values({
        copropertyId: ctx.copropertyId,
        rulePackId: body.rule_pack_id,
        geoEnabled: body.geo_enabled,
        biometricEnabled: body.biometric_enabled,
        earlyToleranceMinutes: body.early_tolerance_minutes,
        lateToleranceMinutes: body.late_tolerance_minutes,
        updatedBy: ctx.userId,
      })
      .onConflictDoUpdate({
        target: attendancePolicies.copropertyId,
        set: {
          rulePackId: body.rule_pack_id,
          geoEnabled: body.geo_enabled,
          biometricEnabled: body.biometric_enabled,
          earlyToleranceMinutes: body.early_tolerance_minutes,
          lateToleranceMinutes: body.late_tolerance_minutes,
          updatedBy: ctx.userId,
          updatedAt: new Date(),
        },
      })
      .returning();
    if (!row) throw new Error("attendance policy upsert returned no row");
    return toPolicyDto(row);
  });
}

export function getAttendancePolicy(ctx: TenantContext): Promise<AttendancePolicyDto> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(attendancePolicies)
      .where(eq(attendancePolicies.copropertyId, ctx.copropertyId));
    if (!row) throw new AttendanceDomainError("attendancePolicyNotFound");
    return toPolicyDto(row);
  });
}

export function createAttendancePost(ctx: TenantContext, body: CreateAttendancePostBody): Promise<AttendancePostDto> {
  return withTenantContext(ctx, async (tx) => {
    const candidate = { id: randomUUID(), copropertyId: ctx.copropertyId, code: body.code, name: body.name, active: true };
    const valid = validateAttendancePost(candidate);
    if (!valid.ok) throw new AttendanceDomainError(ruleErrorKey(valid.error));
    try {
      const [row] = await tx.insert(attendancePosts).values(candidate).returning();
      if (!row) throw new Error("attendance post insert returned no row");
      return toPostDto(row);
    } catch (err) {
      if (isUniqueViolation(err)) throw new AttendanceDomainError("duplicateRecord");
      throw err;
    }
  });
}

export function listAttendancePosts(ctx: TenantContext): Promise<AttendancePostDto[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select()
      .from(attendancePosts)
      .where(eq(attendancePosts.copropertyId, ctx.copropertyId))
      .orderBy(attendancePosts.code);
    return rows.map(toPostDto);
  });
}

async function requireStaffMember(tx: DbTx, copropertyId: string, staffMemberId: string) {
  const [member] = await tx
    .select({ id: staffMembers.id })
    .from(staffMembers)
    .where(and(eq(staffMembers.copropertyId, copropertyId), eq(staffMembers.id, staffMemberId)));
  if (!member) throw new AttendanceDomainError("staffMemberNotFound");
  return member;
}

export function createAttendanceShift(ctx: TenantContext, body: CreateAttendanceShiftBody): Promise<AttendanceShiftDto> {
  return withTenantContext(ctx, async (tx) => {
    if (body.post_id) {
      const [post] = await tx
        .select({ id: attendancePosts.id })
        .from(attendancePosts)
        .where(and(eq(attendancePosts.copropertyId, ctx.copropertyId), eq(attendancePosts.id, body.post_id)));
      if (!post) throw new AttendanceDomainError("attendancePostNotFound");
    }
    if (body.staff_member_id) await requireStaffMember(tx, ctx.copropertyId, body.staff_member_id);
    const candidate: AttendanceShift = {
      id: randomUUID(),
      copropertyId: ctx.copropertyId,
      postId: body.post_id ?? null,
      staffMemberId: body.staff_member_id ?? null,
      startsAt: new Date(body.starts_at),
      endsAt: new Date(body.ends_at),
      status: "draft",
    };
    const valid = validateAttendanceShift(candidate);
    if (!valid.ok) throw new AttendanceDomainError(ruleErrorKey(valid.error));
    const [row] = await tx
      .insert(attendanceShifts)
      .values({
        id: candidate.id,
        copropertyId: candidate.copropertyId,
        postId: candidate.postId,
        staffMemberId: candidate.staffMemberId,
        startsAt: candidate.startsAt,
        endsAt: candidate.endsAt,
        status: candidate.status,
      })
      .returning();
    if (!row) throw new Error("attendance shift insert returned no row");
    return toShiftDto(row);
  });
}

export function listAttendanceShifts(ctx: TenantContext): Promise<AttendanceShiftDto[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select()
      .from(attendanceShifts)
      .where(eq(attendanceShifts.copropertyId, ctx.copropertyId))
      .orderBy(desc(attendanceShifts.startsAt));
    return rows.map(toShiftDto);
  });
}

const SHIFT_TRANSITIONS: Record<string, readonly string[]> = {
  draft: ["published", "cancelled"],
  published: ["cancelled"],
  cancelled: [],
};

export function updateAttendanceShiftStatus(
  ctx: TenantContext,
  shiftId: string,
  body: UpdateAttendanceShiftBody,
): Promise<AttendanceShiftDto> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(attendanceShifts)
      .where(and(eq(attendanceShifts.copropertyId, ctx.copropertyId), eq(attendanceShifts.id, shiftId)))
      .for("update");
    if (!row) throw new AttendanceDomainError("attendanceShiftNotFound");
    if (!(SHIFT_TRANSITIONS[row.status] ?? []).includes(body.status)) {
      throw new AttendanceDomainError("invalidAttendanceTransition");
    }
    const [updated] = await tx
      .update(attendanceShifts)
      .set({ status: body.status })
      .where(and(eq(attendanceShifts.copropertyId, ctx.copropertyId), eq(attendanceShifts.id, shiftId)))
      .returning();
    if (!updated) throw new Error("attendance shift update returned no row");
    return toShiftDto(updated);
  });
}

export function createAttendanceException(
  ctx: TenantContext,
  body: CreateAttendanceExceptionBody,
): Promise<AttendanceExceptionDto> {
  return withTenantContext(ctx, async (tx) => {
    await requireStaffMember(tx, ctx.copropertyId, body.staff_member_id);
    if (body.time_entry_id) {
      const [entry] = await tx
        .select({ id: timeEntries.id })
        .from(timeEntries)
        .where(
          and(
            eq(timeEntries.copropertyId, ctx.copropertyId),
            eq(timeEntries.id, body.time_entry_id),
            eq(timeEntries.staffMemberId, body.staff_member_id),
          ),
        );
      if (!entry) throw new AttendanceDomainError("timeEntryNotFound");
    }
    const candidate: AttendanceException = {
      id: randomUUID(),
      copropertyId: ctx.copropertyId,
      staffMemberId: body.staff_member_id,
      timeEntryId: body.time_entry_id ?? null,
      type: body.type,
      status: "requested",
      requestedBy: ctx.userId,
      approvedBy: null,
    };
    const valid = validateAttendanceException(candidate);
    if (!valid.ok) throw new AttendanceDomainError(ruleErrorKey(valid.error));
    const [row] = await tx
      .insert(attendanceExceptions)
      .values({
        id: candidate.id,
        copropertyId: candidate.copropertyId,
        staffMemberId: candidate.staffMemberId,
        timeEntryId: candidate.timeEntryId,
        type: candidate.type,
        status: candidate.status,
        requestedBy: candidate.requestedBy,
      })
      .returning();
    if (!row) throw new Error("attendance exception insert returned no row");
    return toExceptionDto(row);
  });
}

export function listAttendanceExceptions(ctx: TenantContext): Promise<AttendanceExceptionDto[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select()
      .from(attendanceExceptions)
      .where(eq(attendanceExceptions.copropertyId, ctx.copropertyId))
      .orderBy(desc(attendanceExceptions.createdAt));
    return rows.map(toExceptionDto);
  });
}

export function decideAttendanceExceptionById(
  ctx: TenantContext,
  exceptionId: string,
  decision: "approve" | "reject",
): Promise<AttendanceExceptionDto> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(attendanceExceptions)
      .where(and(eq(attendanceExceptions.copropertyId, ctx.copropertyId), eq(attendanceExceptions.id, exceptionId)))
      .for("update");
    if (!row) throw new AttendanceDomainError("attendanceExceptionNotFound");
    const request: AttendanceException = {
      id: row.id,
      copropertyId: row.copropertyId,
      staffMemberId: row.staffMemberId,
      timeEntryId: row.timeEntryId,
      type: row.type as AttendanceException["type"],
      status: row.status as AttendanceException["status"],
      requestedBy: row.requestedBy,
      approvedBy: row.approvedBy,
    };
    const decided = decideAttendanceException(request, { userId: ctx.userId, roles: ctx.roles }, decision);
    if (!decided.ok) throw new AttendanceDomainError(ruleErrorKey(decided.error));
    const [updated] = await tx
      .update(attendanceExceptions)
      .set({ status: decided.value.status, approvedBy: decided.value.approvedBy, updatedAt: new Date() })
      .where(and(eq(attendanceExceptions.copropertyId, ctx.copropertyId), eq(attendanceExceptions.id, exceptionId)))
      .returning();
    if (!updated) throw new Error("attendance exception update returned no row");
    return toExceptionDto(updated);
  });
}

// ---- Overtime pre-approval (#552 approver != requester, #553 distinct role) ----

export function createOvertimePreApproval(
  ctx: TenantContext,
  body: { staff_member_id: string; date: string; minutes_requested: number },
): Promise<OvertimePreApprovalDto> {
  return withTenantContext(ctx, async (tx) => {
    await requireStaffMember(tx, ctx.copropertyId, body.staff_member_id);
    const created = createOvertimePreApprovalRequest(
      {
        id: randomUUID(),
        copropertyId: ctx.copropertyId,
        staffMemberId: body.staff_member_id,
        date: body.date,
        minutesRequested: body.minutes_requested,
      },
      { userId: ctx.userId, roles: ctx.roles },
    );
    if (!created.ok) throw new AttendanceDomainError(ruleErrorKey(created.error));
    const [row] = await tx
      .insert(overtimePreApprovals)
      .values({
        id: created.value.id,
        copropertyId: created.value.copropertyId,
        staffMemberId: created.value.staffMemberId,
        requestedBy: created.value.requestedBy,
        requestedByRoles: [...created.value.requestedByRoles],
        date: created.value.date,
        minutesRequested: created.value.minutesRequested,
        status: created.value.status,
      })
      .returning();
    if (!row) throw new Error("overtime pre-approval insert returned no row");
    return toOvertimeDto(row);
  });
}

const OVERTIME_LIST_ALL_ROLES = [Role.ADMIN_PH, Role.SUPERVISOR_SEGURIDAD, Role.DIRECTOR] as const;

/** Approvers and the director see the tenant's requests; plain staff see only their own. */
export function listOvertimePreApprovals(ctx: TenantContext): Promise<OvertimePreApprovalDto[]> {
  return withTenantContext(ctx, async (tx) => {
    const seesAll = hasAnyRole(ctx.roles, OVERTIME_LIST_ALL_ROLES);
    const rows = await tx
      .select()
      .from(overtimePreApprovals)
      .where(
        seesAll
          ? eq(overtimePreApprovals.copropertyId, ctx.copropertyId)
          : and(
              eq(overtimePreApprovals.copropertyId, ctx.copropertyId),
              eq(overtimePreApprovals.requestedBy, ctx.userId),
            ),
      )
      .orderBy(desc(overtimePreApprovals.createdAt));
    return rows.map(toOvertimeDto);
  });
}

export function decideOvertimePreApprovalById(
  ctx: TenantContext,
  requestId: string,
  decision: "approve" | "reject",
): Promise<OvertimePreApprovalDto> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(overtimePreApprovals)
      .where(and(eq(overtimePreApprovals.copropertyId, ctx.copropertyId), eq(overtimePreApprovals.id, requestId)))
      .for("update");
    if (!row) throw new AttendanceDomainError("overtimePreApprovalNotFound");
    const request: OvertimePreApproval = {
      id: row.id,
      copropertyId: row.copropertyId,
      staffMemberId: row.staffMemberId,
      requestedBy: row.requestedBy,
      requestedByRoles: row.requestedByRoles,
      approvedBy: row.approvedBy,
      date: row.date,
      minutesRequested: row.minutesRequested,
      status: row.status as OvertimePreApproval["status"],
    };
    const decided = decideOvertimePreApproval(request, { userId: ctx.userId, roles: ctx.roles }, decision);
    if (!decided.ok) throw new AttendanceDomainError(ruleErrorKey(decided.error));
    const [updated] = await tx
      .update(overtimePreApprovals)
      .set({ status: decided.value.status, approvedBy: decided.value.approvedBy, updatedAt: new Date() })
      .where(and(eq(overtimePreApprovals.copropertyId, ctx.copropertyId), eq(overtimePreApprovals.id, requestId)))
      .returning();
    if (!updated) throw new Error("overtime pre-approval update returned no row");

    const event = buildOvertimePreApprovalDecidedEvent(decided.value);
    const streamId = `attendance-overtime:${row.id}`;
    await appendEvents(tx, {
      copropertyId: ctx.copropertyId,
      countryCode: await copropertyCountryCode(tx, ctx.copropertyId),
      streamId,
      expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
      events: [
        {
          type: OVERTIME_PRE_APPROVAL_DECIDED_EVENT,
          payload: event.payload,
          actorUserId: ctx.userId,
          correlationId: randomUUID(),
        },
      ],
    });
    return toOvertimeDto(updated);
  });
}
