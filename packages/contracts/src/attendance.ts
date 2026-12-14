// M39 asistencia laboral, capacidade 1 (marcação por QR e app). Contract only: no table here.
// The time entry is written by the server clock (RN-1); a device event is refused past the skew window.
import { z } from "zod";

/** Ways a human records a time entry in capacity 1. A device event (capacity 3) is not accepted here. */
export const attendanceSourceValues = ["qr", "app"] as const;
export const attendanceSourceSchema = z.enum(attendanceSourceValues);
export type AttendanceSource = z.infer<typeof attendanceSourceSchema>;

/** Entry (ingreso) or exit (salida). A time entry alternates: an entry is followed by an exit. */
export const attendanceKindValues = ["entry", "exit"] as const;
export const attendanceKindSchema = z.enum(attendanceKindValues);
export type AttendanceKind = z.infer<typeof attendanceKindSchema>;

export const createTimeEntryBodySchema = z
  .object({
    source: attendanceSourceSchema,
    /** The post's QR (qr) or the device the app runs on (app); optional, kept for the audit trail. */
    device_id: z.string().uuid().nullable().optional(),
  })
  .strict();
export type CreateTimeEntryBody = z.infer<typeof createTimeEntryBodySchema>;

export const timeEntrySchema = z
  .object({
    id: z.string().uuid(),
    coproperty_id: z.string().uuid(),
    staff_member_id: z.string().uuid(),
    kind: attendanceKindSchema,
    occurred_at: z.string().datetime(),
    source: attendanceSourceSchema,
    device_id: z.string().uuid().nullable(),
    vendor_event_id: z.string().nullable(),
    correction_of: z.string().uuid().nullable(),
    country_code: z.string().length(2),
  })
  .strict();
export type TimeEntryDto = z.infer<typeof timeEntrySchema>;

export const timeEntryResponseSchema = z.object({ time_entry: timeEntrySchema }).strict();
export const timeEntryListResponseSchema = z.object({ time_entries: z.array(timeEntrySchema) }).strict();

// ---- Employment (RN-17, #554) ----
// The recognisable employment kinds. Only `direct` may exist today (CEO decision 2026-12-10, revocable; enforced by
// the staff_members check constraint), but the domain must recognise the non-human kinds to refuse them explicitly
// instead of comparing against a bare literal string at each call site.
export const employmentKindValues = ["direct", "agent", "management_company"] as const;
export const employmentKindSchema = z.enum(employmentKindValues);
export type EmploymentKind = (typeof employmentKindValues)[number];

/** Employment kinds whose holder is a human who may mark time (RN-17). Fail closed: anything else is refused. */
export const HUMAN_EMPLOYMENT_KINDS = ["direct"] as const satisfies readonly EmploymentKind[];

// ---- Domain event for a recorded time entry (#360: mutation and event in the same transaction) ----
export const TIME_ENTRY_RECORDED_EVENT = "attendance.time_entry.recorded.v1" as const;

export const timeEntryRecordedPayloadSchema = z
  .object({
    timeEntryId: z.string().uuid(),
    staffMemberId: z.string().uuid(),
    kind: attendanceKindSchema,
    source: attendanceSourceSchema,
    occurredAt: z.string().datetime(),
  })
  .strict();
export type TimeEntryRecordedPayload = {
  timeEntryId: string;
  staffMemberId: string;
  kind: AttendanceKind;
  source: AttendanceSource;
  occurredAt: string;
};

// ---- Turno, puesto, política y excepción (#551) ----
// Contract only until the F1 serial schema lands the tables (see the schema-gap note in
// apps/api/src/modules/attendance/domain.ts). Field names follow the time-entry DTOs above.
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

export const attendancePostSchema = z
  .object({
    id: z.string().uuid(),
    coproperty_id: z.string().uuid(),
    code: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1).max(120),
    active: z.boolean(),
  })
  .strict();
export type AttendancePostDto = z.infer<typeof attendancePostSchema>;

export const attendanceShiftStatusValues = ["draft", "published", "cancelled"] as const;
export const attendanceShiftStatusSchema = z.enum(attendanceShiftStatusValues);
export type AttendanceShiftStatus = (typeof attendanceShiftStatusValues)[number];

export const attendanceShiftSchema = z
  .object({
    id: z.string().uuid(),
    coproperty_id: z.string().uuid(),
    post_id: z.string().uuid().nullable(),
    staff_member_id: z.string().uuid().nullable(),
    starts_at: z.string().datetime(),
    ends_at: z.string().datetime(),
    status: attendanceShiftStatusSchema,
  })
  .strict()
  .refine((s) => new Date(s.ends_at) > new Date(s.starts_at), { message: "ends_at must be after starts_at", path: ["ends_at"] });
export type AttendanceShiftDto = z.infer<typeof attendanceShiftSchema>;

export const attendancePolicySchema = z
  .object({
    id: z.string().uuid(),
    coproperty_id: z.string().uuid(),
    rule_pack_id: z.string().trim().min(1).max(80),
    geo_enabled: z.boolean(),
    biometric_enabled: z.boolean(),
    early_tolerance_minutes: z.number().int().min(0).max(240),
    late_tolerance_minutes: z.number().int().min(0).max(240),
  })
  .strict();
export type AttendancePolicyDto = z.infer<typeof attendancePolicySchema>;

export const attendanceExceptionTypeValues = ["missing_punch", "late", "unclosed_exit", "absence", "overtime"] as const;
export const attendanceExceptionTypeSchema = z.enum(attendanceExceptionTypeValues);
export type AttendanceExceptionType = (typeof attendanceExceptionTypeValues)[number];

export const attendanceExceptionStatusValues = ["requested", "approved", "rejected"] as const;
export const attendanceExceptionStatusSchema = z.enum(attendanceExceptionStatusValues);
export type AttendanceExceptionStatus = (typeof attendanceExceptionStatusValues)[number];

export const attendanceExceptionSchema = z
  .object({
    id: z.string().uuid(),
    coproperty_id: z.string().uuid(),
    staff_member_id: z.string().uuid(),
    time_entry_id: z.string().uuid().nullable(),
    type: attendanceExceptionTypeSchema,
    status: attendanceExceptionStatusSchema,
    requested_by: z.string().min(1),
    approved_by: z.string().min(1).nullable(),
  })
  .strict()
  .refine((e) => e.status === "requested" || e.approved_by !== null, {
    message: "a decided exception carries approved_by",
    path: ["approved_by"],
  });
export type AttendanceExceptionDto = z.infer<typeof attendanceExceptionSchema>;

// ---- HTTP bodies and responses for turno/puesto/política/excepción (#551) ----
export const upsertAttendancePolicyBodySchema = z
  .object({
    rule_pack_id: z.string().trim().min(1).max(80),
    geo_enabled: z.boolean(),
    biometric_enabled: z.boolean(),
    early_tolerance_minutes: z.number().int().min(0).max(240),
    late_tolerance_minutes: z.number().int().min(0).max(240),
  })
  .strict();
export type UpsertAttendancePolicyBody = z.infer<typeof upsertAttendancePolicyBodySchema>;

export const attendancePolicyResponseSchema = z.object({ policy: attendancePolicySchema }).strict();

export const createAttendancePostBodySchema = z
  .object({
    code: z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/),
    name: z.string().trim().min(1).max(120),
  })
  .strict();
export type CreateAttendancePostBody = z.infer<typeof createAttendancePostBodySchema>;

export const attendancePostResponseSchema = z.object({ post: attendancePostSchema }).strict();
export const attendancePostListResponseSchema = z.object({ posts: z.array(attendancePostSchema) }).strict();

export const createAttendanceShiftBodySchema = z
  .object({
    post_id: z.string().uuid().nullable().optional(),
    staff_member_id: z.string().uuid().nullable().optional(),
    starts_at: z.string().datetime(),
    ends_at: z.string().datetime(),
  })
  .strict()
  .refine((s) => new Date(s.ends_at) > new Date(s.starts_at), { message: "ends_at must be after starts_at", path: ["ends_at"] });
export type CreateAttendanceShiftBody = z.infer<typeof createAttendanceShiftBodySchema>;

export const attendanceShiftStatusUpdateValues = ["published", "cancelled"] as const;
export const updateAttendanceShiftBodySchema = z
  .object({ status: z.enum(attendanceShiftStatusUpdateValues) })
  .strict();
export type UpdateAttendanceShiftBody = z.infer<typeof updateAttendanceShiftBodySchema>;

export const attendanceShiftResponseSchema = z.object({ shift: attendanceShiftSchema }).strict();
export const attendanceShiftListResponseSchema = z.object({ shifts: z.array(attendanceShiftSchema) }).strict();

export const createAttendanceExceptionBodySchema = z
  .object({
    staff_member_id: z.string().uuid(),
    time_entry_id: z.string().uuid().nullable().optional(),
    type: attendanceExceptionTypeSchema,
  })
  .strict();
export type CreateAttendanceExceptionBody = z.infer<typeof createAttendanceExceptionBodySchema>;

export const decideAttendanceExceptionBodySchema = z.object({ decision: z.enum(["approve", "reject"]) }).strict();
export type DecideAttendanceExceptionBody = z.infer<typeof decideAttendanceExceptionBodySchema>;

export const attendanceExceptionResponseSchema = z.object({ exception: attendanceExceptionSchema }).strict();
export const attendanceExceptionListResponseSchema = z.object({ exceptions: z.array(attendanceExceptionSchema) }).strict();

// ---- Overtime pre-approval (#552/#553) ----
// The requester is always the caller, never a body field: approver != requester (C-16) is then enforceable server-side.
export const overtimePreApprovalStatusValues = ["pending", "approved", "rejected", "cancelled"] as const;
export const overtimePreApprovalStatusSchema = z.enum(overtimePreApprovalStatusValues);
export type OvertimePreApprovalStatus = (typeof overtimePreApprovalStatusValues)[number];

export const overtimePreApprovalSchema = z
  .object({
    id: z.string().uuid(),
    coproperty_id: z.string().uuid(),
    staff_member_id: z.string().uuid(),
    requested_by: z.string().min(1),
    /** Roles the registrant acted with, snapshot at request time; the distinct-role rule (#553) reads this. */
    requested_by_roles: z.array(z.string().min(1)),
    approved_by: z.string().min(1).nullable(),
    date: isoDateSchema,
    minutes_requested: z.number().int().min(1).max(1440),
    status: overtimePreApprovalStatusSchema,
  })
  .strict();
export type OvertimePreApprovalDto = z.infer<typeof overtimePreApprovalSchema>;

export const createOvertimePreApprovalBodySchema = z
  .object({
    staff_member_id: z.string().uuid(),
    date: isoDateSchema,
    minutes_requested: z.number().int().min(1).max(1440),
  })
  .strict();

export const OVERTIME_PRE_APPROVAL_DECIDED_EVENT = "attendance.overtime_pre_approval.decided.v1" as const;

export const overtimePreApprovalResponseSchema = z
  .object({ overtime_pre_approval: overtimePreApprovalSchema })
  .strict();
export const overtimePreApprovalListResponseSchema = z
  .object({ overtime_pre_approvals: z.array(overtimePreApprovalSchema) })
  .strict();

export const decideOvertimePreApprovalBodySchema = z.object({ decision: z.enum(["approve", "reject"]) }).strict();
export type DecideOvertimePreApprovalBody = z.infer<typeof decideOvertimePreApprovalBodySchema>;

export const overtimePreApprovalDecidedPayloadSchema = z
  .object({
    overtimePreApprovalId: z.string().uuid(),
    staffMemberId: z.string().uuid(),
    requestedBy: z.string().min(1),
    approvedBy: z.string().min(1),
    decision: z.enum(["approved", "rejected"]),
    date: isoDateSchema,
    minutesRequested: z.number().int().min(1).max(1440),
  })
  .strict();
export type OvertimePreApprovalDecidedPayload = {
  overtimePreApprovalId: string;
  staffMemberId: string;
  requestedBy: string;
  approvedBy: string;
  decision: "approved" | "rejected";
  date: string;
  minutesRequested: number;
};
