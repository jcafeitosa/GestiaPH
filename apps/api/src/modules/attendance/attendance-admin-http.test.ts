// HTTP + Postgres tests for M39 turno/puesto/politica/excepcion (#551) and overtime pre-approval
// (#552/#553) through app.handle: no mocks, real RLS role and real tables (migration 0126).
// Needs TEST_DATABASE_URL; otherwise the suite is skipped.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import {
  OVERTIME_PRE_APPROVAL_DECIDED_EVENT,
  attendanceExceptionListResponseSchema,
  attendanceExceptionResponseSchema,
  attendancePolicyResponseSchema,
  attendancePostListResponseSchema,
  attendancePostResponseSchema,
  attendanceShiftListResponseSchema,
  attendanceShiftResponseSchema,
  overtimePreApprovalDecidedPayloadSchema,
  overtimePreApprovalListResponseSchema,
  overtimePreApprovalResponseSchema,
} from "@gestiaph/contracts/attendance";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import {
  attendanceExceptions,
  attendancePolicies,
  attendancePosts,
  attendanceShifts,
  eventStore,
  memberships,
  overtimePreApprovals,
  staffMembers,
  user,
} from "../../db/schema.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_ETA,
  DEV_USER_IOTA,
  DEV_USER_KAPPA,
  DEV_USER_THETA,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { AttendanceDomainError, decideOvertimePreApprovalById, listAttendancePosts } from "./service.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

// The subject of shifts/exceptions/overtime: its own staff row (no login) so this suite does not race
// the M39 time-entry suite over the staff member linked to DEV_USER_THETA.
const SUBJECT_STAFF_ID = "5b000000-0000-4000-8000-000000000551";

describe.skipIf(!enabled)("M39 attendance admin (HTTP, Postgres)", () => {
  const app = createApp();
  const asAdmin = { user: DEV_USER_ALPHA, copro: DEV_COPROPERTY_A };
  const asSupervisor = { user: DEV_USER_KAPPA, copro: DEV_COPROPERTY_A };
  const asStaff = { user: DEV_USER_THETA, copro: DEV_COPROPERTY_A };
  const asDirector = { user: DEV_USER_ETA, copro: DEV_COPROPERTY_A };
  const asAdminB = { user: DEV_USER_BETA, copro: DEV_COPROPERTY_B };

  type Opts = { user: string; copro: string; method: string; body?: unknown };
  function call(path: string, opts: Opts): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": opts.user, "x-coproperty-id": opts.copro });
    const body = opts.body !== undefined ? JSON.stringify(opts.body) : undefined;
    if (body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: opts.method, headers, body })));
  }

  function ctx(overrides: Partial<TenantContext> & Pick<TenantContext, "userId" | "copropertyId">): TenantContext {
    return {
      managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
      roles: [],
      principalKind: "human",
      ...overrides,
    };
  }

  beforeAll(async () => {
    const now = new Date();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCopropertiesLinked([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ]);
    for (const id of [DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_ETA, DEV_USER_IOTA, DEV_USER_KAPPA, DEV_USER_THETA]) {
      await db
        .insert(user)
        .values({ id, name: "attendance-admin-http", email: `${id}@test.local`, emailVerified: true, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    const roles: Array<[string, string]> = [
      [DEV_USER_ALPHA, DEV_COPROPERTY_A],
      [DEV_USER_BETA, DEV_COPROPERTY_B],
      [DEV_USER_ETA, DEV_COPROPERTY_A],
      [DEV_USER_IOTA, DEV_COPROPERTY_A],
      [DEV_USER_KAPPA, DEV_COPROPERTY_A],
      [DEV_USER_THETA, DEV_COPROPERTY_A],
    ];
    for (const [userId, copropertyId] of roles) {
      await ownerTx(copropertyId, (tx) =>
        tx
          .insert(memberships)
          .values({ userId, copropertyId, roles: ["staff"], managementCompanyId: DEV_MANAGEMENT_COMPANY_ID })
          .onConflictDoNothing(),
      );
    }
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .insert(staffMembers)
        .values({ id: SUBJECT_STAFF_ID, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", fullName: "Colaborador M39 admin" })
        .onConflictDoNothing(),
    );
  });

  async function clean(copropertyId: string): Promise<void> {
    await ownerTx(copropertyId, async (tx) => {
      await tx.delete(attendanceExceptions);
      await tx.delete(attendanceShifts);
      await tx.delete(overtimePreApprovals);
      await tx.delete(attendancePosts);
      await tx.delete(attendancePolicies);
    });
  }

  beforeEach(async () => {
    await clean(DEV_COPROPERTY_A);
    await clean(DEV_COPROPERTY_B);
  });

  afterAll(async () => {
    await clean(DEV_COPROPERTY_A);
    await clean(DEV_COPROPERTY_B);
    await ownerTx(DEV_COPROPERTY_A, (tx) => tx.delete(staffMembers).where(eq(staffMembers.id, SUBJECT_STAFF_ID)));
  });

  test("policy: 404 before configuration, admin writes, director and staff read, director cannot write", async () => {
    const missing = await call("/v1/attendance/policy", { ...asAdmin, method: "GET" });
    expect(missing.status).toBe(404);

    const body = {
      rule_pack_id: "co-labor-2026-01",
      geo_enabled: false,
      biometric_enabled: false,
      early_tolerance_minutes: 15,
      late_tolerance_minutes: 10,
    };
    const put = await call("/v1/attendance/policy", { ...asAdmin, method: "PUT", body });
    expect(put.status).toBe(200);
    expect(attendancePolicyResponseSchema.parse(await put.json()).policy.rule_pack_id).toBe("co-labor-2026-01");

    // Upsert: one row per coproperty, second write replaces it.
    const again = await call("/v1/attendance/policy", {
      ...asAdmin,
      method: "PUT",
      body: { ...body, late_tolerance_minutes: 20 },
    });
    expect(again.status).toBe(200);
    expect(attendancePolicyResponseSchema.parse(await again.json()).policy.late_tolerance_minutes).toBe(20);

    for (const who of [asDirector, asStaff]) {
      const read = await call("/v1/attendance/policy", { ...who, method: "GET" });
      expect(read.status).toBe(200);
    }
    const directorWrite = await call("/v1/attendance/policy", { ...asDirector, method: "PUT", body });
    expect(directorWrite.status).toBe(403);
    const supervisorWrite = await call("/v1/attendance/policy", { ...asSupervisor, method: "PUT", body });
    expect(supervisorWrite.status).toBe(200);
  });

  test("posts: unique code per coproperty, tenant-scoped list, RLS fails closed without GUC", async () => {
    const created = await call("/v1/attendance/posts", {
      ...asAdmin,
      method: "POST",
      body: { code: "POR-01", name: "Portería principal" },
    });
    expect(created.status).toBe(201);
    const post = attendancePostResponseSchema.parse(await created.json()).post;
    expect(post.coproperty_id).toBe(DEV_COPROPERTY_A);

    const duplicate = await call("/v1/attendance/posts", {
      ...asAdmin,
      method: "POST",
      body: { code: "POR-01", name: "Otra portería" },
    });
    expect(duplicate.status).toBe(409);

    const listedByDirector = await call("/v1/attendance/posts", { ...asDirector, method: "GET" });
    expect(listedByDirector.status).toBe(200);
    expect(attendancePostListResponseSchema.parse(await listedByDirector.json()).posts).toHaveLength(1);

    // B is a different tenant: its list is empty even though A has a post.
    const listedByB = await call("/v1/attendance/posts", { ...asAdminB, method: "GET" });
    expect(listedByB.status).toBe(200);
    expect(attendancePostListResponseSchema.parse(await listedByB.json()).posts).toHaveLength(0);

    // Rule C fail-closed: no app.coproperty_id GUC on this connection => zero rows.
    const withoutGuc = await db.select().from(attendancePosts);
    expect(withoutGuc).toHaveLength(0);
  });

  test("shifts: bad window 400, created draft, published, listed; invalid transition 409", async () => {
    const post = attendancePostResponseSchema.parse(
      await (
        await call("/v1/attendance/posts", { ...asAdmin, method: "POST", body: { code: "POR-02", name: "Portería norte" } })
      ).json(),
    ).post;

    const inverted = await call("/v1/attendance/shifts", {
      ...asAdmin,
      method: "POST",
      body: {
        post_id: post.id,
        staff_member_id: SUBJECT_STAFF_ID,
        starts_at: "2026-12-11T16:00:00.000Z",
        ends_at: "2026-12-11T08:00:00.000Z",
      },
    });
    expect(inverted.status).toBe(400);

    const created = await call("/v1/attendance/shifts", {
      ...asAdmin,
      method: "POST",
      body: {
        post_id: post.id,
        staff_member_id: SUBJECT_STAFF_ID,
        starts_at: "2026-12-11T13:00:00.000Z",
        ends_at: "2026-12-11T22:00:00.000Z",
      },
    });
    expect(created.status).toBe(201);
    const shift = attendanceShiftResponseSchema.parse(await created.json()).shift;
    expect(shift.status).toBe("draft");

    const published = await call(`/v1/attendance/shifts/${shift.id}`, {
      ...asAdmin,
      method: "PATCH",
      body: { status: "published" },
    });
    expect(published.status).toBe(200);
    expect(attendanceShiftResponseSchema.parse(await published.json()).shift.status).toBe("published");

    const listed = await call("/v1/attendance/shifts", { ...asDirector, method: "GET" });
    expect(listed.status).toBe(200);
    expect(attendanceShiftListResponseSchema.parse(await listed.json()).shifts).toHaveLength(1);

    const backToDraft = await call(`/v1/attendance/shifts/${shift.id}`, {
      ...asAdmin,
      method: "PATCH",
      body: { status: "published" },
    });
    expect(backToDraft.status).toBe(409);

    const unknownPost = await call("/v1/attendance/shifts", {
      ...asAdmin,
      method: "POST",
      body: {
        post_id: "00000000-0000-4000-8000-000000009999",
        starts_at: "2026-12-11T13:00:00.000Z",
        ends_at: "2026-12-11T22:00:00.000Z",
      },
    });
    expect(unknownPost.status).toBe(404);

    const notFound = await call("/v1/attendance/shifts/00000000-0000-4000-8000-000000009999", {
      ...asAdmin,
      method: "PATCH",
      body: { status: "cancelled" },
    });
    expect(notFound.status).toBe(404);
  });

  test("exceptions: requester cannot decide their own; a supervisor decides; a decided one is 409", async () => {
    const created = await call("/v1/attendance/exceptions", {
      ...asAdmin,
      method: "POST",
      body: { staff_member_id: SUBJECT_STAFF_ID, type: "late" },
    });
    expect(created.status).toBe(201);
    const exception = attendanceExceptionResponseSchema.parse(await created.json()).exception;
    expect(exception.status).toBe("requested");
    expect(exception.requested_by).toBe(DEV_USER_ALPHA);
    expect(exception.approved_by).toBeNull();

    const self = await call(`/v1/attendance/exceptions/${exception.id}/decision`, {
      ...asAdmin,
      method: "POST",
      body: { decision: "approve" },
    });
    expect(self.status).toBe(403);
    expect(((await self.json()) as { error?: string }).error).toBe("self_approval_forbidden");

    const decided = await call(`/v1/attendance/exceptions/${exception.id}/decision`, {
      ...asSupervisor,
      method: "POST",
      body: { decision: "approve" },
    });
    expect(decided.status).toBe(200);
    const approved = attendanceExceptionResponseSchema.parse(await decided.json()).exception;
    expect(approved.status).toBe("approved");
    expect(approved.approved_by).toBe(DEV_USER_KAPPA);

    const twice = await call(`/v1/attendance/exceptions/${exception.id}/decision`, {
      ...asSupervisor,
      method: "POST",
      body: { decision: "reject" },
    });
    expect(twice.status).toBe(409);

    const listed = await call("/v1/attendance/exceptions", { ...asDirector, method: "GET" });
    expect(attendanceExceptionListResponseSchema.parse(await listed.json()).exceptions).toHaveLength(1);

    const badTimeEntry = await call("/v1/attendance/exceptions", {
      ...asAdmin,
      method: "POST",
      body: { staff_member_id: SUBJECT_STAFF_ID, time_entry_id: "00000000-0000-4000-8000-000000009999", type: "absence" },
    });
    expect(badTimeEntry.status).toBe(404);
  });

  test("overtime: staff requests, admin approves, event appended, second decision 409", async () => {
    const created = await call("/v1/attendance/overtime-pre-approvals", {
      ...asStaff,
      method: "POST",
      body: { staff_member_id: SUBJECT_STAFF_ID, date: "2026-12-11", minutes_requested: 120 },
    });
    expect(created.status).toBe(201);
    const request = overtimePreApprovalResponseSchema.parse(await created.json()).overtime_pre_approval;
    expect(request.status).toBe("pending");
    expect(request.requested_by).toBe(DEV_USER_THETA);
    expect(request.requested_by_roles).toEqual(["staff"]);

    const approved = await call(`/v1/attendance/overtime-pre-approvals/${request.id}/decision`, {
      ...asAdmin,
      method: "POST",
      body: { decision: "approve" },
    });
    expect(approved.status).toBe(200);
    const decided = overtimePreApprovalResponseSchema.parse(await approved.json()).overtime_pre_approval;
    expect(decided.status).toBe("approved");
    expect(decided.approved_by).toBe(DEV_USER_ALPHA);

    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select()
        .from(eventStore)
        .where(and(eq(eventStore.streamId, `attendance-overtime:${request.id}`), eq(eventStore.type, OVERTIME_PRE_APPROVAL_DECIDED_EVENT))),
    );
    expect(events).toHaveLength(1);
    const payload = overtimePreApprovalDecidedPayloadSchema.parse(events[0]?.payload);
    expect(payload.requestedBy).toBe(DEV_USER_THETA);
    expect(payload.approvedBy).toBe(DEV_USER_ALPHA);
    expect(payload.decision).toBe("approved");

    const twice = await call(`/v1/attendance/overtime-pre-approvals/${request.id}/decision`, {
      ...asAdmin,
      method: "POST",
      body: { decision: "reject" },
    });
    expect(twice.status).toBe(409);

    const listed = await call("/v1/attendance/overtime-pre-approvals", { ...asDirector, method: "GET" });
    expect(overtimePreApprovalListResponseSchema.parse(await listed.json()).overtime_pre_approvals).toHaveLength(1);
  });

  test("#552: the requester cannot approve their own overtime over HTTP", async () => {
    const created = await call("/v1/attendance/overtime-pre-approvals", {
      ...asAdmin,
      method: "POST",
      body: { staff_member_id: SUBJECT_STAFF_ID, date: "2026-12-11", minutes_requested: 60 },
    });
    const request = overtimePreApprovalResponseSchema.parse(await created.json()).overtime_pre_approval;
    const self = await call(`/v1/attendance/overtime-pre-approvals/${request.id}/decision`, {
      ...asAdmin,
      method: "POST",
      body: { decision: "approve" },
    });
    expect(self.status).toBe(403);
    expect(((await self.json()) as { error?: string }).error).toBe("self_approval_forbidden");
  });

  test("#553: same approver role as the registrant is refused and leaves the row pending", async () => {
    const created = await call("/v1/attendance/overtime-pre-approvals", {
      ...asAdmin,
      method: "POST",
      body: { staff_member_id: SUBJECT_STAFF_ID, date: "2026-12-11", minutes_requested: 60 },
    });
    const request = overtimePreApprovalResponseSchema.parse(await created.json()).overtime_pre_approval;

    // Another admin_ph holder: same approver role as the registrant, so RN-8/C-16 refuses the decision.
    const otherAdmin = ctx({ userId: DEV_USER_IOTA, copropertyId: DEV_COPROPERTY_A, roles: ["admin_ph"] });
    let refusal: unknown;
    try {
      await decideOvertimePreApprovalById(otherAdmin, request.id, "approve");
    } catch (err) {
      refusal = err;
    }
    expect(refusal).toBeInstanceOf(AttendanceDomainError);
    expect((refusal as AttendanceDomainError).key).toBe("distinctRoleRequired");

    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(overtimePreApprovals).where(eq(overtimePreApprovals.id, request.id)),
    );
    expect(row?.status).toBe("pending");
    expect(row?.approvedBy).toBeNull();

    // A supervisor holds a distinct approver role: the same request is decided.
    const bySupervisor = await call(`/v1/attendance/overtime-pre-approvals/${request.id}/decision`, {
      ...asSupervisor,
      method: "POST",
      body: { decision: "approve" },
    });
    expect(bySupervisor.status).toBe(200);
  });

  test("malformed path ids are a 400, never a database error", async () => {
    const shift = await call("/v1/attendance/shifts/not-a-uuid", { ...asAdmin, method: "PATCH", body: { status: "cancelled" } });
    expect(shift.status).toBe(400);
    const exception = await call("/v1/attendance/exceptions/not-a-uuid/decision", {
      ...asAdmin,
      method: "POST",
      body: { decision: "approve" },
    });
    expect(exception.status).toBe(400);
    const overtime = await call("/v1/attendance/overtime-pre-approvals/not-a-uuid/decision", {
      ...asAdmin,
      method: "POST",
      body: { decision: "approve" },
    });
    expect(overtime.status).toBe(400);
  });

  test("cross-tenant: B cannot read or decide A's rows through RLS", async () => {
    const created = await call("/v1/attendance/overtime-pre-approvals", {
      ...asAdmin,
      method: "POST",
      body: { staff_member_id: SUBJECT_STAFF_ID, date: "2026-12-11", minutes_requested: 30 },
    });
    const request = overtimePreApprovalResponseSchema.parse(await created.json()).overtime_pre_approval;

    const ctxB = ctx({ userId: DEV_USER_BETA, copropertyId: DEV_COPROPERTY_B, roles: ["admin_ph"] });
    expect(await listAttendancePosts(ctxB)).toHaveLength(0);
    let crossTenant: unknown;
    try {
      await decideOvertimePreApprovalById(ctxB, request.id, "approve");
    } catch (err) {
      crossTenant = err;
    }
    expect(crossTenant).toBeInstanceOf(AttendanceDomainError);
    expect((crossTenant as AttendanceDomainError).key).toBe("overtimePreApprovalNotFound");

    // The HTTP path in B does not list A's request either.
    const listed = await call("/v1/attendance/overtime-pre-approvals", { ...asAdminB, method: "GET" });
    expect(overtimePreApprovalListResponseSchema.parse(await listed.json()).overtime_pre_approvals).toHaveLength(0);

    const unknown = await call("/v1/attendance/overtime-pre-approvals/00000000-0000-4000-8000-000000009999/decision", {
      ...asAdmin,
      method: "POST",
      body: { decision: "approve" },
    });
    expect(unknown.status).toBe(404);
  });
});
