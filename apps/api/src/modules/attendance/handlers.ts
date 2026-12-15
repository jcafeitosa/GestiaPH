// M39 routes. Time entries: only the staff role marks its own time. Turno/puesto/politica/excepcion (#551):
// the conjunto admin or the security supervisor configures and decides, the director reads. Overtime
// pre-approval (#552/#553): staff and approvers request; approvers decide, and the domain refuses
// self-approval and same-role approval.
import {
  createAttendanceExceptionBodySchema,
  createAttendancePostBodySchema,
  createAttendanceShiftBodySchema,
  createOvertimePreApprovalBodySchema,
  createTimeEntryBodySchema,
  decideAttendanceExceptionBodySchema,
  decideOvertimePreApprovalBodySchema,
  updateAttendanceShiftBodySchema,
  upsertAttendancePolicyBodySchema,
} from "@gestiaph/contracts/attendance";
import type { z } from "zod";
import { requireTenantContext } from "../../tenant/guard.ts";
import { isUuidV4 } from "../../tenant/auth-dev.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { hasAnyRole, Role } from "../../auth/roles.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  AttendanceDomainError,
  createAttendanceException,
  createAttendancePost,
  createAttendanceShift,
  createOvertimePreApproval,
  decideAttendanceExceptionById,
  decideOvertimePreApprovalById,
  getAttendancePolicy,
  listAttendanceExceptions,
  listAttendancePosts,
  listAttendanceShifts,
  listOvertimePreApprovals,
  listOwnTimeEntries,
  recordTimeEntry,
  updateAttendanceShiftStatus,
  upsertAttendancePolicy,
} from "./service.ts";

const CONFIGURE_ROLES = [Role.ADMIN_PH, Role.SUPERVISOR_SEGURIDAD] as const;
const CONFIGURE_OR_READ_ROLES = [Role.ADMIN_PH, Role.SUPERVISOR_SEGURIDAD, Role.DIRECTOR] as const;
const OVERTIME_REQUEST_ROLES = [Role.STAFF, Role.ADMIN_PH, Role.SUPERVISOR_SEGURIDAD] as const;
const OVERTIME_READ_ROLES = [Role.STAFF, Role.ADMIN_PH, Role.SUPERVISOR_SEGURIDAD, Role.DIRECTOR] as const;

async function tenantContext(request: Request): Promise<TenantContext | Response> {
  return requireTenantContext(request);
}

function requireRoles(ctx: TenantContext, roles: readonly string[]): Response | null {
  return hasAnyRole(ctx.roles, roles) ? null : errorResponse("forbiddenRole");
}

async function parseBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T> | Response> {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = schema.safeParse(body);
  return parsed.success ? parsed.data : errorResponse("validationFailed");
}

async function domainCall(fn: () => Promise<unknown>, status = 200): Promise<Response> {
  try {
    return Response.json(await fn(), { status });
  } catch (err) {
    if (err instanceof AttendanceDomainError) return errorResponse(err.key);
    throw err;
  }
}

// ---- Time entries (capacidad 1) ----

export async function handleCreateTimeEntry(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.includes(Role.STAFF)) return errorResponse("forbiddenRole");
  const bodyOrErr = await parseBody(request, createTimeEntryBodySchema);
  if (bodyOrErr instanceof Response) return bodyOrErr;
  return domainCall(async () => ({ time_entry: await recordTimeEntry(ctxOrErr, bodyOrErr) }), 201);
}

export async function handleListOwnTimeEntries(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.includes(Role.STAFF)) return errorResponse("forbiddenRole");
  return Response.json({ time_entries: await listOwnTimeEntries(ctxOrErr) });
}

// ---- Puesto, politica, turno, excepcion (#551) ----

export async function handleGetAttendancePolicy(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  return domainCall(async () => ({ policy: await getAttendancePolicy(ctxOrErr) }));
}

export async function handleUpsertAttendancePolicy(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_ROLES);
  if (roleErr) return roleErr;
  const bodyOrErr = await parseBody(request, upsertAttendancePolicyBodySchema);
  if (bodyOrErr instanceof Response) return bodyOrErr;
  return domainCall(async () => ({ policy: await upsertAttendancePolicy(ctxOrErr, bodyOrErr) }));
}

export async function handleCreateAttendancePost(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_ROLES);
  if (roleErr) return roleErr;
  const bodyOrErr = await parseBody(request, createAttendancePostBodySchema);
  if (bodyOrErr instanceof Response) return bodyOrErr;
  return domainCall(async () => ({ post: await createAttendancePost(ctxOrErr, bodyOrErr) }), 201);
}

export async function handleListAttendancePosts(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_OR_READ_ROLES);
  if (roleErr) return roleErr;
  return Response.json({ posts: await listAttendancePosts(ctxOrErr) });
}

export async function handleCreateAttendanceShift(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_ROLES);
  if (roleErr) return roleErr;
  const bodyOrErr = await parseBody(request, createAttendanceShiftBodySchema);
  if (bodyOrErr instanceof Response) return bodyOrErr;
  return domainCall(async () => ({ shift: await createAttendanceShift(ctxOrErr, bodyOrErr) }), 201);
}

export async function handleListAttendanceShifts(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_OR_READ_ROLES);
  if (roleErr) return roleErr;
  return Response.json({ shifts: await listAttendanceShifts(ctxOrErr) });
}

export async function handleUpdateAttendanceShift(request: Request, shiftId: string): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!isUuidV4(shiftId)) return errorResponse("validationFailed");
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_ROLES);
  if (roleErr) return roleErr;
  const bodyOrErr = await parseBody(request, updateAttendanceShiftBodySchema);
  if (bodyOrErr instanceof Response) return bodyOrErr;
  return domainCall(async () => ({ shift: await updateAttendanceShiftStatus(ctxOrErr, shiftId, bodyOrErr) }));
}

export async function handleCreateAttendanceException(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_ROLES);
  if (roleErr) return roleErr;
  const bodyOrErr = await parseBody(request, createAttendanceExceptionBodySchema);
  if (bodyOrErr instanceof Response) return bodyOrErr;
  return domainCall(async () => ({ exception: await createAttendanceException(ctxOrErr, bodyOrErr) }), 201);
}

export async function handleListAttendanceExceptions(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_OR_READ_ROLES);
  if (roleErr) return roleErr;
  return Response.json({ exceptions: await listAttendanceExceptions(ctxOrErr) });
}

export async function handleDecideAttendanceException(request: Request, exceptionId: string): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!isUuidV4(exceptionId)) return errorResponse("validationFailed");
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_ROLES);
  if (roleErr) return roleErr;
  const bodyOrErr = await parseBody(request, decideAttendanceExceptionBodySchema);
  if (bodyOrErr instanceof Response) return bodyOrErr;
  return domainCall(async () => ({
    exception: await decideAttendanceExceptionById(ctxOrErr, exceptionId, bodyOrErr.decision),
  }));
}

// ---- Overtime pre-approval (#552/#553) ----

export async function handleCreateOvertimePreApproval(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const roleErr = requireRoles(ctxOrErr, OVERTIME_REQUEST_ROLES);
  if (roleErr) return roleErr;
  const bodyOrErr = await parseBody(request, createOvertimePreApprovalBodySchema);
  if (bodyOrErr instanceof Response) return bodyOrErr;
  return domainCall(async () => ({ overtime_pre_approval: await createOvertimePreApproval(ctxOrErr, bodyOrErr) }), 201);
}

export async function handleListOvertimePreApprovals(request: Request): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const roleErr = requireRoles(ctxOrErr, OVERTIME_READ_ROLES);
  if (roleErr) return roleErr;
  return Response.json({ overtime_pre_approvals: await listOvertimePreApprovals(ctxOrErr) });
}

export async function handleDecideOvertimePreApproval(request: Request, requestId: string): Promise<Response> {
  const ctxOrErr = await tenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!isUuidV4(requestId)) return errorResponse("validationFailed");
  const roleErr = requireRoles(ctxOrErr, CONFIGURE_ROLES);
  if (roleErr) return roleErr;
  const bodyOrErr = await parseBody(request, decideOvertimePreApprovalBodySchema);
  if (bodyOrErr instanceof Response) return bodyOrErr;
  return domainCall(async () => ({
    overtime_pre_approval: await decideOvertimePreApprovalById(ctxOrErr, requestId, bodyOrErr.decision),
  }));
}
