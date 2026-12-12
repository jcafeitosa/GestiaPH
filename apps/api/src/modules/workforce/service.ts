// Staff core for M52 (pessoal). Every function runs in withTenantContext: RLS limits rows to the coproperty of the
// context, and each write inserts its staff_change_log row and its staff.assignment.changed.v1 event (assignment
// writes only) in the same transaction. Only employment = 'direct' exists (CEO decision 2026-12-10, revocable).
import { randomUUID } from "node:crypto";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import {
  normalizeStaffDocumentNumber,
  STAFF_ASSIGNMENT_CHANGED_EVENT,
  type StaffAssignmentChangedPayload,
} from "@gestiaph/contracts/staff";
import { appendEvents } from "../../events/event-store.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import {
  memberships,
  staffAssignments,
  staffChangeLog,
  staffMembers,
  staffRoleCatalog,
  staffTeams,
  type StaffAssignment,
  type StaffMember,
} from "../../db/schema.ts";
import { blindIndex, decryptField, encryptField, lastFour, maskTail } from "../../security/field-crypto.ts";
import type { tenantErrors } from "../../tenant/errors.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  staffDocumentAad,
  staffDocumentIndexValue,
  userLinkRefusal,
  type StaffAssignmentInput,
  type StaffAssignmentPatch,
  type StaffDocumentType,
  type StaffMemberInput,
} from "./validate.ts";
import { provisionWorkforceCatalogTx } from "./catalog.ts";

/** Domain refusals. The key is a tenantErrors key, so the handler answers with errorResponse(err.key). */
export type StaffErrorKey = Extract<
  keyof typeof tenantErrors,
  | "roleNotInCatalog"
  | "roleTeamMismatch"
  | "supervisorInvalid"
  | "staffMemberInactive"
  | "staffAssignmentDuplicate"
  | "staffAssignmentClosed"
  | "validationFailed"
  | "userNotInTenant"
  | "staffUserTaken"
  | "staffDocumentTaken"
>;

export class StaffDomainError extends Error {
  constructor(readonly key: StaffErrorKey) {
    super(`staff domain refusal: ${key}`);
    this.name = "StaffDomainError";
  }
}

export type StaffMemberRow = {
  id: string;
  copropertyId: string;
  employment: "direct";
  countryCode: string;
  fullName: string;
  userId: string | null;
  active: boolean;
  /** Document type and mask only. The number is never part of a row. */
  documentType: StaffDocumentType | null;
  documentMasked: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StaffAssignmentRow = {
  id: string;
  copropertyId: string;
  staffId: string;
  teamCode: string;
  roleCode: string;
  supervisorStaffId: string | null;
  validFrom: string;
  validTo: string | null;
  status: string;
};

export type StaffTeamRow = {
  id: string;
  copropertyId: string;
  teamCode: string;
  nameEs: string | null;
};

export type StaffRoleRow = {
  id: string;
  copropertyId: string;
  roleCode: string;
  teamCode: string;
  nameEs: string | null;
};

export type StaffCatalogRows = { teams: StaffTeamRow[]; roles: StaffRoleRow[] };

export type StaffMemberWithAssignments = StaffMemberRow & { assignments: StaffAssignmentRow[] };

export type CreatedStaff = { staff: StaffMemberRow; assignment: StaffAssignmentRow | null };

/**
 * Explicit field mapping: a stored row can never leak a column that was not listed here. documentMasked is passed in
 * (computed from the plaintext where it is known, or by readDocumentMask); the mapper never sees the number.
 */
export function toStaffMemberRow(r: StaffMember, documentMasked: string | null): StaffMemberRow {
  return {
    id: r.id,
    copropertyId: r.copropertyId,
    employment: "direct",
    countryCode: r.countryCode,
    fullName: r.fullName,
    userId: r.userId,
    active: r.active,
    documentType: (r.documentType as StaffDocumentType | null) ?? null,
    documentMasked,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/**
 * Mask of a stored row's document: decrypted here, with the row's own AAD, and reduced to the mask inside this
 * function. The plaintext is a local value and is not returned. A payload that does not verify throws FieldCryptoError.
 */
function readDocumentMask(r: StaffMember): string | null {
  if (r.documentType === null || r.documentCiphertext === null) return null;
  const number = decryptField(r.documentCiphertext, staffDocumentAad(r.copropertyId, r.id));
  return maskTail(lastFour(number));
}

/** Row to response, with the mask read from the stored ciphertext. */
function staffRowOf(r: StaffMember): StaffMemberRow {
  return toStaffMemberRow(r, readDocumentMask(r));
}

export function toStaffAssignmentRow(r: StaffAssignment): StaffAssignmentRow {
  return {
    id: r.id,
    copropertyId: r.copropertyId,
    staffId: r.staffId,
    teamCode: r.teamCode,
    roleCode: r.roleCode,
    supervisorStaffId: r.supervisorStaffId,
    validFrom: r.validFrom,
    validTo: r.validTo,
    status: r.status,
  };
}

export function toStaffTeamRow(r: typeof staffTeams.$inferSelect): StaffTeamRow {
  return { id: r.id, copropertyId: r.copropertyId, teamCode: r.teamCode, nameEs: r.nameEs };
}

export function toStaffRoleRow(r: typeof staffRoleCatalog.$inferSelect): StaffRoleRow {
  return {
    id: r.id,
    copropertyId: r.copropertyId,
    roleCode: r.roleCode,
    teamCode: r.teamCode,
    nameEs: r.nameEs,
  };
}

/** Minimum fields for the change log: no name, no user id. */
function logFields(a: StaffAssignmentRow): Record<string, unknown> {
  return {
    teamCode: a.teamCode,
    roleCode: a.roleCode,
    supervisorStaffId: a.supervisorStaffId,
    validFrom: a.validFrom,
    validTo: a.validTo,
    status: a.status,
  };
}

async function logChange(
  tx: DbTx,
  ctx: TenantContext,
  staffId: string,
  action: "create" | "assign" | "update_assignment" | "end_assignment",
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): Promise<void> {
  await tx.insert(staffChangeLog).values({
    copropertyId: ctx.copropertyId,
    staffId,
    action,
    actorUserId: ctx.userId,
    before,
    after,
  });
}

async function currentStreamVersion(tx: DbTx, copropertyId: string, streamId: string): Promise<number> {
  const rows = await tx.execute(
    sql`select coalesce(max(stream_version), 0)::int as v from event_store where coproperty_id = ${copropertyId}::uuid and stream_id = ${streamId}`,
  );
  const first = (rows as unknown as Array<{ v: number }>)[0];
  return Number(first?.v ?? 0);
}

function staffStreamId(staffId: string): string {
  return `staff:${staffId}`;
}

async function emitAssignmentChanged(
  tx: DbTx,
  ctx: TenantContext,
  member: StaffMember,
  assignment: StaffAssignmentRow,
): Promise<void> {
  const streamId = staffStreamId(member.id);
  const payload: StaffAssignmentChangedPayload = {
    staffId: member.id,
    assignmentId: assignment.id,
    roleCode: assignment.roleCode,
    teamCode: assignment.teamCode as StaffAssignmentChangedPayload["teamCode"],
    status: assignment.status as StaffAssignmentChangedPayload["status"],
  };
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    countryCode: member.countryCode,
    streamId,
    expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
    events: [
      {
        type: STAFF_ASSIGNMENT_CHANGED_EVENT,
        payload,
        actorUserId: ctx.userId,
        correlationId: randomUUID(),
      },
    ],
  });
}

async function findMember(tx: DbTx, copropertyId: string, id: string): Promise<StaffMember | undefined> {
  const [row] = await tx
    .select()
    .from(staffMembers)
    .where(and(eq(staffMembers.id, id), eq(staffMembers.copropertyId, copropertyId)));
  return row;
}

/**
 * Teams and the role catalog, flat, each row carrying copropertyId. Readable by admin_ph and portería (handler decides).
 * First use provisions the closed spec catalog in this transaction (see catalog.ts: no production coproperty
 * creation entry point exists yet), so a new tenant never meets an empty catalog.
 */
export function listStaffTeams(ctx: TenantContext): Promise<StaffCatalogRows> {
  return withTenantContext(ctx, async (tx) => {
    await provisionWorkforceCatalogTx(tx, ctx.copropertyId);
    const teams = await tx
      .select()
      .from(staffTeams)
      .where(eq(staffTeams.copropertyId, ctx.copropertyId))
      .orderBy(asc(staffTeams.teamCode));
    const roles = await tx
      .select()
      .from(staffRoleCatalog)
      .where(eq(staffRoleCatalog.copropertyId, ctx.copropertyId))
      .orderBy(asc(staffRoleCatalog.roleCode));
    return { teams: teams.map(toStaffTeamRow), roles: roles.map(toStaffRoleRow) };
  });
}

/**
 * Creates the member and, when given, its first assignment: one transaction, one change-log row per write, one
 * staff.assignment.changed.v1 event. A user link is refused unless the user has a membership in this coproperty and
 * no other staff member of this coproperty already uses that user id.
 */
export function createStaffMember(ctx: TenantContext, input: StaffMemberInput): Promise<CreatedStaff> {
  return withTenantContext(ctx, async (tx) => {
    if (input.userId !== null) {
      const [membership] = await tx
        .select({ userId: memberships.userId })
        .from(memberships)
        .where(and(eq(memberships.userId, input.userId), eq(memberships.copropertyId, ctx.copropertyId)));
      const [linked] = await tx
        .select({ id: staffMembers.id })
        .from(staffMembers)
        .where(and(eq(staffMembers.copropertyId, ctx.copropertyId), eq(staffMembers.userId, input.userId)));
      const refusal = userLinkRefusal({
        membershipInCoproperty: membership !== undefined,
        alreadyLinkedInCoproperty: linked !== undefined,
      });
      if (refusal) throw new StaffDomainError(refusal);
    }

    // The staff id is generated here, before encryption: it is part of the AAD that binds the ciphertext to its row.
    const staffId = randomUUID();
    const document = input.document ? encryptDocument(ctx.copropertyId, staffId, input.document) : null;
    if (document) {
      const [duplicate] = await tx
        .select({ id: staffMembers.id })
        .from(staffMembers)
        .where(and(eq(staffMembers.copropertyId, ctx.copropertyId), eq(staffMembers.documentBlindIndex, document.blindIndex)));
      if (duplicate) throw new StaffDomainError("staffDocumentTaken");
    }

    let row: StaffMember | undefined;
    try {
      [row] = await tx
        .insert(staffMembers)
        .values({
          id: staffId,
          copropertyId: ctx.copropertyId,
          employment: "direct",
          countryCode: input.countryCode,
          fullName: input.fullName,
          userId: input.userId,
          documentType: document?.type ?? null,
          documentCiphertext: document?.ciphertext ?? null,
          documentBlindIndex: document?.blindIndex ?? null,
        })
        .returning();
    } catch (err) {
      // Concurrent create with the same document: the partial unique index is the final guard.
      if (document && isUniqueViolation(err)) throw new StaffDomainError("staffDocumentTaken");
      throw err;
    }
    if (!row) throw new Error("staff member insert returned no row");
    await logChange(tx, ctx, row.id, "create", null, { countryCode: row.countryCode, active: row.active });

    // The mask comes from the number in hand (no decryption needed on the create path).
    const staff = toStaffMemberRow(row, document?.masked ?? null);
    if (!input.assignment) return { staff, assignment: null };
    const assignment = await insertAssignment(tx, ctx, row, input.assignment);
    return { staff, assignment };
  });
}

/**
 * Encrypts the canonical number under the AAD of its row and derives the tenant-scoped blind index and the mask.
 * Runs before any query or write; the plaintext is not kept past this call (it is not in the returned object, the
 * change log or the event payload).
 */
function encryptDocument(
  copropertyId: string,
  staffId: string,
  input: { type: StaffDocumentType; number: string },
): { type: StaffDocumentType; ciphertext: string; blindIndex: string; masked: string } {
  const number = normalizeStaffDocumentNumber(input.number);
  return {
    type: input.type,
    ciphertext: encryptField(number, staffDocumentAad(copropertyId, staffId)),
    blindIndex: blindIndex(staffDocumentIndexValue(copropertyId, input.type, number)),
    masked: maskTail(lastFour(number)),
  };
}

/** Members of the coproperty with all their assignments. Each document is read as a mask only (decrypted in this file). */
export function listStaffMembers(ctx: TenantContext): Promise<StaffMemberWithAssignments[]> {
  return withTenantContext(ctx, async (tx) => {
    const members = await tx
      .select()
      .from(staffMembers)
      .where(eq(staffMembers.copropertyId, ctx.copropertyId))
      .orderBy(asc(staffMembers.fullName));
    const assignments = await tx
      .select()
      .from(staffAssignments)
      .where(eq(staffAssignments.copropertyId, ctx.copropertyId))
      .orderBy(asc(staffAssignments.validFrom));
    return members.map((m) => ({
      ...staffRowOf(m),
      assignments: assignments.filter((a) => a.staffId === m.id).map(toStaffAssignmentRow),
    }));
  });
}

/** Returns null when the member is not visible in this coproperty (missing or another tenant's). */
export function createStaffAssignment(
  ctx: TenantContext,
  staffId: string,
  input: StaffAssignmentInput,
): Promise<StaffAssignmentRow | null> {
  return withTenantContext(ctx, async (tx) => {
    const member = await findMember(tx, ctx.copropertyId, staffId);
    if (!member) return null;
    return insertAssignment(tx, ctx, member, input);
  });
}

/** Validates and inserts one open assignment, with its change-log row and event. Runs inside the caller's transaction. */
async function insertAssignment(
  tx: DbTx,
  ctx: TenantContext,
  member: StaffMember,
  input: StaffAssignmentInput,
): Promise<StaffAssignmentRow> {
  const staffId = member.id;
  if (!member.active) throw new StaffDomainError("staffMemberInactive");

  // Same ensure-on-first-use as listStaffTeams: a tenant that never opened the catalog still assigns.
  await provisionWorkforceCatalogTx(tx, ctx.copropertyId);
  const [role] = await tx
    .select()
    .from(staffRoleCatalog)
    .where(and(eq(staffRoleCatalog.copropertyId, ctx.copropertyId), eq(staffRoleCatalog.roleCode, input.roleCode)));
  if (!role) throw new StaffDomainError("roleNotInCatalog");
  if (role.teamCode !== input.teamCode) throw new StaffDomainError("roleTeamMismatch");

  if (input.supervisorStaffId) {
    if (input.supervisorStaffId === staffId) throw new StaffDomainError("supervisorInvalid");
    const supervisor = await findMember(tx, ctx.copropertyId, input.supervisorStaffId);
    if (!supervisor || !supervisor.active) throw new StaffDomainError("supervisorInvalid");
  }

  const [open] = await tx
    .select({ id: staffAssignments.id })
    .from(staffAssignments)
    .where(
      and(
        eq(staffAssignments.copropertyId, ctx.copropertyId),
        eq(staffAssignments.staffId, staffId),
        eq(staffAssignments.roleCode, input.roleCode),
        isNull(staffAssignments.validTo),
      ),
    );
  if (open) throw new StaffDomainError("staffAssignmentDuplicate");

  let row: StaffAssignment | undefined;
  try {
    [row] = await tx
      .insert(staffAssignments)
      .values({
        copropertyId: ctx.copropertyId,
        staffId,
        teamCode: input.teamCode,
        roleCode: input.roleCode,
        supervisorStaffId: input.supervisorStaffId,
        validFrom: input.validFrom,
        validTo: input.validTo,
        status: "active",
      })
      .returning();
  } catch (err) {
    // Concurrent open assignment for the same role: the partial unique index is the final guard.
    if (isUniqueViolation(err)) throw new StaffDomainError("staffAssignmentDuplicate");
    throw err;
  }
  if (!row) throw new Error("staff assignment insert returned no row");
  const out = toStaffAssignmentRow(row);
  await logChange(tx, ctx, staffId, "assign", null, logFields(out));
  await emitAssignmentChanged(tx, ctx, member, out);
  return out;
}

/**
 * Ends (validTo) and/or changes the status of one assignment. Returns null when the assignment is not visible for
 * this member in this coproperty. A closed assignment (validTo set) is final.
 */
export function updateStaffAssignment(
  ctx: TenantContext,
  staffId: string,
  assignmentId: string,
  patch: StaffAssignmentPatch,
): Promise<StaffAssignmentRow | null> {
  return withTenantContext(ctx, async (tx) => {
    const [current] = await tx
      .select()
      .from(staffAssignments)
      .where(
        and(
          eq(staffAssignments.id, assignmentId),
          eq(staffAssignments.staffId, staffId),
          eq(staffAssignments.copropertyId, ctx.copropertyId),
        ),
      );
    if (!current) return null;
    const member = await findMember(tx, ctx.copropertyId, staffId);
    if (!member) return null;
    if (current.validTo !== null) throw new StaffDomainError("staffAssignmentClosed");
    if (patch.validTo !== undefined && patch.validTo < current.validFrom) {
      throw new StaffDomainError("validationFailed");
    }

    const [row] = await tx
      .update(staffAssignments)
      .set({
        ...(patch.validTo !== undefined ? { validTo: patch.validTo } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
      })
      .where(and(eq(staffAssignments.id, assignmentId), eq(staffAssignments.copropertyId, ctx.copropertyId)))
      .returning();
    if (!row) throw new Error("staff assignment update returned no row");

    const before = toStaffAssignmentRow(current);
    const after = toStaffAssignmentRow(row);
    const action = patch.validTo !== undefined ? "end_assignment" : "update_assignment";
    await logChange(tx, ctx, staffId, action, logFields(before), logFields(after));
    await emitAssignmentChanged(tx, ctx, member, after);
    return after;
  });
}

/** The caller's own staff record and assignments. Null when the user has no staff record in this coproperty. */
export function getOwnStaff(ctx: TenantContext): Promise<StaffMemberWithAssignments | null> {
  return withTenantContext(ctx, async (tx) => {
    const [member] = await tx
      .select()
      .from(staffMembers)
      .where(and(eq(staffMembers.copropertyId, ctx.copropertyId), eq(staffMembers.userId, ctx.userId)));
    if (!member) return null;
    const assignments = await tx
      .select()
      .from(staffAssignments)
      .where(and(eq(staffAssignments.copropertyId, ctx.copropertyId), eq(staffAssignments.staffId, member.id)))
      .orderBy(asc(staffAssignments.validFrom));
    return { ...staffRowOf(member), assignments: assignments.map(toStaffAssignmentRow) };
  });
}
