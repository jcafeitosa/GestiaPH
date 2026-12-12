// Pure validation for the M52 staff core. No database: every rule here is decided before the first query.
// CEO decision 2026-12-10 (revocable): only employment = 'direct'.
import {
  isValidStaffDocumentNumber,
  normalizeStaffDocumentNumber,
  STAFF_ASSIGNMENT_STATUSES,
  STAFF_DOCUMENT_TYPES,
  STAFF_TEAM_CODES,
} from "@gestiaph/contracts/staff";

export type StaffTeamCode = (typeof STAFF_TEAM_CODES)[number];
export type StaffAssignmentStatus = (typeof STAFF_ASSIGNMENT_STATUSES)[number];
export type StaffDocumentType = (typeof STAFF_DOCUMENT_TYPES)[number];

/** Document as sent. number is the canonical form (normalizeStaffDocumentNumber); it is encrypted before any write. */
export type StaffDocumentInput = { type: StaffDocumentType; number: string };

export type StaffMemberInput = {
  countryCode: string;
  fullName: string;
  userId: string | null;
  document?: StaffDocumentInput | null;
  /** Optional first assignment, created in the same transaction as the member. validTo is always null here. */
  assignment?: StaffAssignmentInput | null;
};

export type StaffAssignmentInput = {
  teamCode: StaffTeamCode;
  roleCode: string;
  supervisorStaffId: string | null;
  validFrom: string;
  validTo: string | null;
};

export type StaffAssignmentPatch = {
  validTo?: string;
  status?: StaffAssignmentStatus;
};

const NAME_MAX = 200;
const USER_ID_MAX = 200;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLE_RE = /^[a-z][a-z_]{1,39}$/;
const COUNTRY_RE = /^[A-Z]{2}$/;

const MEMBER_KEYS = ["employment", "countryCode", "fullName", "userId", "document", "assignment"];
const DOCUMENT_KEYS = ["type", "number"];
const NEW_ASSIGNMENT_KEYS = ["teamCode", "roleCode", "supervisorStaffId", "validFrom"];
const ASSIGNMENT_KEYS = ["staffId", "teamCode", "roleCode", "supervisorStaffId", "validFrom", "validTo"];
const PATCH_KEYS = ["validTo", "status"];

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

/**
 * AAD of the encrypted document: binds the ciphertext to its row (staff id) and its tenant (coproperty id), so a
 * ciphertext copied to another row or another tenant fails authentication. Ids are lower-cased (uuid is case-free).
 */
export function staffDocumentAad(copropertyId: string, staffId: string): string {
  return `${copropertyId.toLowerCase()}|${staffId.toLowerCase()}|document`;
}

/**
 * Value under the blind index: tenant, type and canonical number. The tenant is part of it, so the same document in
 * another coproperty gives another index (the index is never comparable across tenants).
 */
export function staffDocumentIndexValue(copropertyId: string, type: StaffDocumentType, number: string): string {
  return `${copropertyId.toLowerCase()}|${type}|${normalizeStaffDocumentNumber(number)}`;
}

/** YYYY-MM-DD that is also a real calendar date (rejects 2026-02-31). */
export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function hasOnlyKeys(body: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(body).every((k) => allowed.includes(k));
}

function trimmed(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 && t.length <= max ? t : null;
}

/** Unknown keys (for example document_number) are refused, not silently dropped. */
export function parseStaffMemberInput(body: Record<string, unknown>): StaffMemberInput | null {
  if (!hasOnlyKeys(body, MEMBER_KEYS)) return null;
  if (body.employment !== undefined && body.employment !== "direct") return null;
  const countryCode = body.countryCode;
  if (typeof countryCode !== "string" || !COUNTRY_RE.test(countryCode)) return null;
  const fullName = trimmed(body.fullName, NAME_MAX);
  if (!fullName) return null;
  let userId: string | null = null;
  if (body.userId !== undefined && body.userId !== null) {
    userId = trimmed(body.userId, USER_ID_MAX);
    if (!userId) return null;
  }
  let document: StaffDocumentInput | null = null;
  if (body.document !== undefined && body.document !== null) {
    document = parseStaffDocumentInput(body.document);
    if (!document) return null;
  }
  let assignment: StaffAssignmentInput | null = null;
  if (body.assignment !== undefined && body.assignment !== null) {
    if (typeof body.assignment !== "object" || Array.isArray(body.assignment)) return null;
    assignment = parseNewStaffAssignment(body.assignment as Record<string, unknown>);
    if (!assignment) return null;
  }
  return { countryCode, fullName, userId, document, assignment };
}

/**
 * Optional document {type, number}. Both keys are required, the type must be one of the catalog codes, and the
 * number must be a valid canonical number after normalization. Returns the canonical number, never the raw input.
 */
export function parseStaffDocumentInput(value: unknown): StaffDocumentInput | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  if (!hasOnlyKeys(body, DOCUMENT_KEYS)) return null;
  if (typeof body.type !== "string" || !(STAFF_DOCUMENT_TYPES as readonly string[]).includes(body.type)) return null;
  if (typeof body.number !== "string" || body.number.length > 40) return null;
  const number = normalizeStaffDocumentNumber(body.number);
  if (!isValidStaffDocumentNumber(number)) return null;
  return { type: body.type as StaffDocumentType, number };
}

/**
 * Assignment sent with a new member: teamCode, roleCode, supervisorStaffId and validFrom only. There is no staffId
 * (the member is created in the same request) and no validTo (it starts open).
 */
export function parseNewStaffAssignment(body: Record<string, unknown>): StaffAssignmentInput | null {
  if (!hasOnlyKeys(body, NEW_ASSIGNMENT_KEYS)) return null;
  return parseStaffAssignmentInput(body);
}

/**
 * Pure rule for linking a user to a staff member. The membership lookup and the duplicate lookup happen in the
 * service (they need the database); this decides the refusal from their results.
 */
export function userLinkRefusal(found: {
  membershipInCoproperty: boolean;
  alreadyLinkedInCoproperty: boolean;
}): "userNotInTenant" | "staffUserTaken" | null {
  if (!found.membershipInCoproperty) return "userNotInTenant";
  if (found.alreadyLinkedInCoproperty) return "staffUserTaken";
  return null;
}

/**
 * The staffId in the body is optional; when present it must match the path id (checked by the handler).
 * Returns the body fields that the service needs, or null when any field is invalid.
 */
export function parseStaffAssignmentInput(body: Record<string, unknown>): StaffAssignmentInput | null {
  if (!hasOnlyKeys(body, ASSIGNMENT_KEYS)) return null;
  if (body.staffId !== undefined && !isUuid(body.staffId)) return null;
  const teamCode = body.teamCode;
  if (typeof teamCode !== "string" || !(STAFF_TEAM_CODES as readonly string[]).includes(teamCode)) return null;
  const roleCode = typeof body.roleCode === "string" ? body.roleCode.trim() : "";
  if (!ROLE_RE.test(roleCode)) return null;
  let supervisorStaffId: string | null = null;
  if (body.supervisorStaffId !== undefined && body.supervisorStaffId !== null) {
    if (!isUuid(body.supervisorStaffId)) return null;
    supervisorStaffId = body.supervisorStaffId;
  }
  if (!isIsoDate(body.validFrom)) return null;
  const validFrom = body.validFrom;
  let validTo: string | null = null;
  if (body.validTo !== undefined && body.validTo !== null) {
    if (!isIsoDate(body.validTo)) return null;
    if (body.validTo < validFrom) return null;
    validTo = body.validTo;
  }
  return { teamCode: teamCode as StaffTeamCode, roleCode, supervisorStaffId, validFrom, validTo };
}

/**
 * Partial update for an assignment: end it with validTo, change its status, or both. validTo must be a real date;
 * the check against the stored validFrom happens in the service, which reads it.
 */
export function parseStaffAssignmentPatch(body: Record<string, unknown>): StaffAssignmentPatch | null {
  if (!hasOnlyKeys(body, PATCH_KEYS)) return null;
  const out: StaffAssignmentPatch = {};
  if (body.validTo !== undefined) {
    if (!isIsoDate(body.validTo)) return null;
    out.validTo = body.validTo;
  }
  if (body.status !== undefined) {
    if (typeof body.status !== "string" || !(STAFF_ASSIGNMENT_STATUSES as readonly string[]).includes(body.status)) {
      return null;
    }
    out.status = body.status as StaffAssignmentStatus;
  }
  return Object.keys(out).length > 0 ? out : null;
}
