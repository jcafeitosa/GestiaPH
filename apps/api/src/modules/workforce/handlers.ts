// Staff core routes (M52). Writes: admin_ph only. Teams: admin_ph and porteria. Own record (/staff/me): staff only.
// Residente and copropietario are refused on every route. A foreign id answers 404 (RLS hides the row).
import { personalDataIntakeResponse, resolvePersonalDataIntakeMode } from "../../compliance/personal-data-gate.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { Role } from "../../auth/roles.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  createStaffAssignment,
  createStaffMember,
  getOwnStaff,
  listStaffMembers,
  listStaffTeams,
  StaffDomainError,
  updateStaffAssignment,
} from "./service.ts";
import {
  isUuid,
  parseStaffAssignmentInput,
  parseStaffAssignmentPatch,
  parseStaffMemberInput,
} from "./validate.ts";

export const canReadTeams = (roles: readonly string[]): boolean =>
  roles.includes(Role.ADMIN_PH) || roles.includes(Role.PORTERIA);
export const canWriteStaff = (roles: readonly string[]): boolean => roles.includes(Role.ADMIN_PH);
export const canReadOwnStaff = (roles: readonly string[]): boolean => roles.includes(Role.STAFF);

async function guard(request: Request, allowed: (roles: readonly string[]) => boolean) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!allowed(ctxOrErr.roles)) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

/** Body of GET /v1/workforce/teams: teams and roles, flat (staffCatalogResponseSchema). */
export async function handleListStaffTeams(request: Request): Promise<Response> {
  const ctxOrErr = await guard(request, canReadTeams);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const catalog = await listStaffTeams(ctxOrErr);
  return Response.json({ teams: catalog.teams, roles: catalog.roles });
}

export async function handleCreateStaffMember(request: Request): Promise<Response> {
  const ctxOrErr = await guard(request, canWriteStaff);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  // RF-149 (#421): staff_members intake with real personal data stays blocked until the legal opinion.
  // Synthetic development intake stays allowed; the staff document is optional on every path.
  const intakeBlocked = personalDataIntakeResponse(await resolvePersonalDataIntakeMode(ctxOrErr));
  if (intakeBlocked) return intakeBlocked;
  const body = await readJson(request);
  const input = body ? parseStaffMemberInput(body) : null;
  if (!input) return errorResponse("validationFailed");
  try {
    const created = await createStaffMember(ctxOrErr, input);
    return Response.json({ staff: created.staff, assignment: created.assignment }, { status: 201 });
  } catch (err) {
    if (err instanceof StaffDomainError) return errorResponse(err.key);
    throw err;
  }
}

export async function handleListStaffMembers(request: Request): Promise<Response> {
  const ctxOrErr = await guard(request, canWriteStaff);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  return Response.json({ items: await listStaffMembers(ctxOrErr) });
}

export async function handleCreateStaffAssignment(request: Request, staffId: string): Promise<Response> {
  const ctxOrErr = await guard(request, canWriteStaff);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!isUuid(staffId)) return errorResponse("staffMemberNotFound");
  const body = await readJson(request);
  if (!body || (body.staffId !== undefined && body.staffId !== staffId)) return errorResponse("validationFailed");
  const input = parseStaffAssignmentInput(body);
  if (!input) return errorResponse("validationFailed");
  try {
    const assignment = await createStaffAssignment(ctxOrErr, staffId, input);
    if (!assignment) return errorResponse("staffMemberNotFound");
    return Response.json({ assignment }, { status: 201 });
  } catch (err) {
    if (err instanceof StaffDomainError) return errorResponse(err.key);
    throw err;
  }
}

export async function handleUpdateStaffAssignment(
  request: Request,
  staffId: string,
  assignmentId: string,
): Promise<Response> {
  const ctxOrErr = await guard(request, canWriteStaff);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!isUuid(staffId) || !isUuid(assignmentId)) return errorResponse("staffAssignmentNotFound");
  const body = await readJson(request);
  const patch = body ? parseStaffAssignmentPatch(body) : null;
  if (!patch) return errorResponse("validationFailed");
  try {
    const assignment = await updateStaffAssignment(ctxOrErr, staffId, assignmentId, patch);
    if (!assignment) return errorResponse("staffAssignmentNotFound");
    return Response.json({ assignment });
  } catch (err) {
    if (err instanceof StaffDomainError) return errorResponse(err.key);
    throw err;
  }
}

export async function handleGetOwnStaff(request: Request): Promise<Response> {
  const ctxOrErr: TenantContext | Response = await guard(request, canReadOwnStaff);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const staff = await getOwnStaff(ctxOrErr);
  if (!staff) return errorResponse("staffMemberNotFound");
  return Response.json({ staff });
}
