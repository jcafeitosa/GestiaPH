import { describe, expect, test } from "bun:test";
import {
  OVERTIME_PRE_APPROVAL_DECIDED_EVENT,
  overtimePreApprovalDecidedPayloadSchema,
} from "@gestiaph/contracts/attendance";
import {
  buildOvertimePreApprovalDecidedEvent,
  checkMarkAgainstShift,
  createOvertimePreApprovalRequest,
  decideAttendanceException,
  decideOvertimePreApproval,
  isValidIsoDate,
  validateAttendanceException,
  validateAttendancePolicy,
  validateAttendancePost,
  validateAttendanceShift,
  type AttendanceException,
  type AttendancePolicy,
  type AttendanceShift,
  type OvertimePreApproval,
} from "./domain.ts";

const policy: AttendancePolicy = {
  copropertyId: "copro-1",
  rulePackId: "co-labor-2026-01",
  geoEnabled: false,
  biometricEnabled: false,
  earlyToleranceMinutes: 30,
  lateToleranceMinutes: 15,
};

const shift: AttendanceShift = {
  id: "shift-1",
  copropertyId: "copro-1",
  postId: "post-1",
  staffMemberId: "staff-1",
  startsAt: new Date("2026-12-11T08:00:00Z"),
  endsAt: new Date("2026-12-11T16:00:00Z"),
  status: "published",
};

describe("M39 turno/puesto/politica (#551): pure domain validation", () => {
  test("a puesto with a code and a name is valid; blank or overlong fields are not", () => {
    const post = { id: "post-1", copropertyId: "copro-1", code: "POR-01", name: "Porteria principal", active: true };
    expect(validateAttendancePost(post)).toEqual({ ok: true });
    expect(validateAttendancePost({ ...post, code: "  " })).toEqual({ ok: false, error: { error: "invalid_attendance_post" } });
    expect(validateAttendancePost({ ...post, code: "con espacios" })).toEqual({ ok: false, error: { error: "invalid_attendance_post" } });
    expect(validateAttendancePost({ ...post, name: "" })).toEqual({ ok: false, error: { error: "invalid_attendance_post" } });
    expect(validateAttendancePost({ ...post, name: "x".repeat(121) })).toEqual({ ok: false, error: { error: "invalid_attendance_post" } });
  });

  test("a policy needs a rule pack and integer tolerances within a day-quarter bound", () => {
    expect(validateAttendancePolicy(policy)).toEqual({ ok: true });
    expect(validateAttendancePolicy({ ...policy, rulePackId: " " })).toEqual({ ok: false, error: { error: "invalid_attendance_policy" } });
    expect(validateAttendancePolicy({ ...policy, earlyToleranceMinutes: -1 })).toEqual({ ok: false, error: { error: "invalid_attendance_policy" } });
    expect(validateAttendancePolicy({ ...policy, lateToleranceMinutes: 1.5 })).toEqual({ ok: false, error: { error: "invalid_attendance_policy" } });
    expect(validateAttendancePolicy({ ...policy, lateToleranceMinutes: 241 })).toEqual({ ok: false, error: { error: "invalid_attendance_policy" } });
  });

  test("a turno must end after it starts and span at most a day", () => {
    expect(validateAttendanceShift(shift)).toEqual({ ok: true });
    const inverted = { ...shift, startsAt: shift.endsAt, endsAt: shift.startsAt };
    expect(validateAttendanceShift(inverted)).toEqual({ ok: false, error: { error: "invalid_shift" } });
    const tooLong = { ...shift, endsAt: new Date("2026-12-12T08:00:01Z") };
    expect(validateAttendanceShift(tooLong)).toEqual({ ok: false, error: { error: "invalid_shift" } });
    const undated = { ...shift, startsAt: new Date("not-a-date") };
    expect(validateAttendanceShift(undated)).toEqual({ ok: false, error: { error: "invalid_shift" } });
  });

  test("app marking is tied to a published turno, inside its window plus tolerances (boundaries inclusive)", () => {
    expect(checkMarkAgainstShift(new Date("2026-12-11T08:00:00Z"), shift, policy)).toEqual({ ok: true });
    expect(checkMarkAgainstShift(new Date("2026-12-11T07:30:00Z"), shift, policy)).toEqual({ ok: true });
    expect(checkMarkAgainstShift(new Date("2026-12-11T16:15:00Z"), shift, policy)).toEqual({ ok: true });
    expect(checkMarkAgainstShift(new Date("2026-12-11T07:29:00Z"), shift, policy)).toEqual({ ok: false, error: { error: "outside_shift_window" } });
    expect(checkMarkAgainstShift(new Date("2026-12-11T16:16:00Z"), shift, policy)).toEqual({ ok: false, error: { error: "outside_shift_window" } });
    expect(checkMarkAgainstShift(new Date("2026-12-11T09:00:00Z"), { ...shift, status: "draft" }, policy)).toEqual({ ok: false, error: { error: "invalid_shift" } });
    expect(checkMarkAgainstShift(new Date("2026-12-11T09:00:00Z"), { ...shift, status: "cancelled" }, policy)).toEqual({ ok: false, error: { error: "invalid_shift" } });
  });
});

describe("M39 excepcion (#551): a supervisor decides, never the requester", () => {
  const exception: AttendanceException = {
    id: "exc-1",
    copropertyId: "copro-1",
    staffMemberId: "staff-1",
    timeEntryId: null,
    type: "missing_punch",
    status: "requested",
    requestedBy: "user-staff",
    approvedBy: null,
  };

  test("validation: a decided exception carries a decider distinct from the requester", () => {
    expect(validateAttendanceException(exception)).toEqual({ ok: true });
    expect(validateAttendanceException({ ...exception, approvedBy: "user-admin" })).toEqual({ ok: false, error: { error: "invalid_attendance_exception" } });
    const decided: AttendanceException = { ...exception, status: "approved", approvedBy: "user-admin" };
    expect(validateAttendanceException(decided)).toEqual({ ok: true });
    expect(validateAttendanceException({ ...decided, approvedBy: "user-staff" })).toEqual({ ok: false, error: { error: "invalid_attendance_exception" } });
  });

  test("the requester cannot decide their own exception, even holding an approver role", () => {
    expect(decideAttendanceException(exception, { userId: "user-staff", roles: ["admin_ph"] }, "approve")).toEqual({
      ok: false,
      error: { error: "self_approval_forbidden" },
    });
  });

  test("plain staff cannot decide; admin_ph and supervisor_seguridad can", () => {
    expect(decideAttendanceException(exception, { userId: "user-otro", roles: ["staff"] }, "approve")).toEqual({
      ok: false,
      error: { error: "approver_role_required" },
    });
    const byAdmin = decideAttendanceException(exception, { userId: "user-admin", roles: ["admin_ph"] }, "approve");
    expect(byAdmin).toEqual({ ok: true, value: { ...exception, status: "approved", approvedBy: "user-admin" } });
    const bySupervisor = decideAttendanceException(exception, { userId: "user-sup", roles: ["supervisor_seguridad"] }, "reject");
    expect(bySupervisor).toEqual({ ok: true, value: { ...exception, status: "rejected", approvedBy: "user-sup" } });
  });

  test("a decided exception cannot be decided again", () => {
    const decided: AttendanceException = { ...exception, status: "approved", approvedBy: "user-admin" };
    expect(decideAttendanceException(decided, { userId: "user-admin-2", roles: ["admin_ph"] }, "reject")).toEqual({
      ok: false,
      error: { error: "approval_not_pending" },
    });
  });
});

const OVERTIME_ID = "11111111-1111-4111-8111-111111111111";
const OVERTIME_STAFF_ID = "22222222-2222-4222-8222-222222222222";

function pendingOvertime(requestedByRoles: readonly string[]): OvertimePreApproval {
  return {
    id: OVERTIME_ID,
    copropertyId: "copro-1",
    staffMemberId: OVERTIME_STAFF_ID,
    requestedBy: "user-staff",
    requestedByRoles,
    approvedBy: null,
    date: "2026-12-11",
    minutesRequested: 120,
    status: "pending",
  };
}

describe("M39 overtime pre-approval (#552/#553): C-16 separation of duties", () => {
  test("creating snapshots the caller as requester with their roles, pending", () => {
    const created = createOvertimePreApprovalRequest(
      { id: OVERTIME_ID, copropertyId: "copro-1", staffMemberId: OVERTIME_STAFF_ID, date: "2026-12-11", minutesRequested: 120 },
      { userId: "user-staff", roles: ["staff"] },
    );
    expect(created).toEqual({ ok: true, value: pendingOvertime(["staff"]) });
  });

  test("minutes must be a positive whole day-bounded amount and the date a real calendar day", () => {
    const input = { id: "ot-1", copropertyId: "copro-1", staffMemberId: "staff-1", date: "2026-12-11", minutesRequested: 60 };
    const requester = { userId: "user-staff", roles: ["staff"] };
    for (const minutesRequested of [0, -5, 1.5, 1441]) {
      expect(createOvertimePreApprovalRequest({ ...input, minutesRequested }, requester)).toEqual({
        ok: false,
        error: { error: "invalid_overtime_request" },
      });
    }
    for (const date of ["2026-02-30", "2026-13-01", "11/12/2026", "2026-12-11 "]) {
      expect(createOvertimePreApprovalRequest({ ...input, date }, requester)).toEqual({
        ok: false,
        error: { error: "invalid_overtime_request" },
      });
    }
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
  });

  test("#552: the requester can never approve their own overtime, whatever roles they hold", () => {
    const request = pendingOvertime(["staff"]);
    expect(decideOvertimePreApproval(request, { userId: "user-staff", roles: ["staff", "admin_ph"] }, "approve")).toEqual({
      ok: false,
      error: { error: "self_approval_forbidden" },
    });
  });

  test("#553: approval needs an approver role distinct from the registrant role", () => {
    const staffRequest = pendingOvertime(["staff"]);
    // porteria is not an approver role at all
    expect(decideOvertimePreApproval(staffRequest, { userId: "user-por", roles: ["porteria"] }, "approve")).toEqual({
      ok: false,
      error: { error: "approver_role_required" },
    });
    // staff registered, admin approves from a distinct role: allowed
    const approved = decideOvertimePreApproval(staffRequest, { userId: "user-admin", roles: ["admin_ph"] }, "approve");
    expect(approved).toEqual({ ok: true, value: { ...staffRequest, status: "approved", approvedBy: "user-admin" } });
    // a mixed-role approver acts from the distinct admin role: allowed
    expect(decideOvertimePreApproval(staffRequest, { userId: "user-mixto", roles: ["staff", "admin_ph"] }, "approve").ok).toBe(true);
    // admin registered, a second admin approves from the same role: refused
    const adminRequest = pendingOvertime(["admin_ph"]);
    expect(decideOvertimePreApproval(adminRequest, { userId: "user-admin-2", roles: ["admin_ph"] }, "approve")).toEqual({
      ok: false,
      error: { error: "distinct_role_required" },
    });
    // registrant held both approver roles; approver holds only one of them: still not distinct
    const dualRequest = pendingOvertime(["admin_ph", "supervisor_seguridad"]);
    expect(decideOvertimePreApproval(dualRequest, { userId: "user-sup", roles: ["supervisor_seguridad"] }, "approve")).toEqual({
      ok: false,
      error: { error: "distinct_role_required" },
    });
  });

  test("a decided request cannot be decided again; rejection is a decision too", () => {
    const decided = pendingOvertime(["staff"]);
    decided.status = "rejected";
    decided.approvedBy = "user-admin";
    expect(decideOvertimePreApproval(decided, { userId: "user-admin", roles: ["admin_ph"] }, "approve")).toEqual({
      ok: false,
      error: { error: "approval_not_pending" },
    });
    const rejected = decideOvertimePreApproval(pendingOvertime(["staff"]), { userId: "user-sup", roles: ["supervisor_seguridad"] }, "reject");
    expect(rejected.ok && rejected.value.status).toBe("rejected");
  });

  test("the decided event carries the C-16 actors and validates against its contract", () => {
    const decided = decideOvertimePreApproval(pendingOvertime(["staff"]), { userId: "user-admin", roles: ["admin_ph"] }, "approve");
    if (!decided.ok) throw new Error("expected an approved decision");
    const event = buildOvertimePreApprovalDecidedEvent(decided.value);
    expect(event.type).toBe(OVERTIME_PRE_APPROVAL_DECIDED_EVENT);
    expect(OVERTIME_PRE_APPROVAL_DECIDED_EVENT).toBe("attendance.overtime_pre_approval.decided.v1");
    expect(overtimePreApprovalDecidedPayloadSchema.parse(event.payload)).toEqual({
      overtimePreApprovalId: OVERTIME_ID,
      staffMemberId: OVERTIME_STAFF_ID,
      requestedBy: "user-staff",
      approvedBy: "user-admin",
      decision: "approved",
      date: "2026-12-11",
      minutesRequested: 120,
    });
    expect(() => buildOvertimePreApprovalDecidedEvent(pendingOvertime(["staff"]))).toThrow("requires a decided request");
  });
});
