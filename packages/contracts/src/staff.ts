import { z } from "zod";

// M52 staff core. Decision CEO 2026-12-10 (revocable): only employment = 'direct'.
// No agent, no management_company. The document number is accepted on create and stored encrypted; responses
// carry only documentType and documentMasked, never the number.

export const STAFF_TEAM_CODES = ["operativo", "administrativo_conjunto"] as const;
export const STAFF_ASSIGNMENT_STATUSES = ["active", "suspended", "revoked"] as const;
export const STAFF_DOCUMENT_TYPES = ["CC", "CE", "PA", "NIT", "PEP", "PPT"] as const;

/**
 * Canonical form of a document number: no spaces, dots or hyphens, upper case. The blind index and the last four
 * characters are computed from this form, so "1.020-304 050" and "1020304050" are the same document.
 */
export function normalizeStaffDocumentNumber(raw: string): string {
  return raw.replace(/[\s.-]/g, "").toUpperCase();
}

/** Canonical numbers are 4 to 20 letters or digits. */
export function isValidStaffDocumentNumber(normalized: string): boolean {
  return /^[A-Z0-9]{4,20}$/.test(normalized);
}

export const staffDocumentInputSchema = z
  .object({
    type: z.enum(STAFF_DOCUMENT_TYPES),
    number: z
      .string()
      .max(40)
      .refine((v) => isValidStaffDocumentNumber(normalizeStaffDocumentNumber(v)), {
        message: "document number must be 4 to 20 letters or digits",
      }),
  })
  .strict();

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");
const roleCode = z.string().trim().regex(/^[a-z][a-z_]{1,39}$/);

export const staffTeamSchema = z.object({
  id: z.string().uuid(),
  copropertyId: z.string().uuid(),
  teamCode: z.enum(STAFF_TEAM_CODES),
  nameEs: z.string().nullable(),
});

export const staffRoleSchema = z.object({
  id: z.string().uuid(),
  copropertyId: z.string().uuid(),
  roleCode,
  teamCode: z.enum(STAFF_TEAM_CODES),
  nameEs: z.string().nullable(),
});

export const staffMemberSchema = z.object({
  id: z.string().uuid(),
  copropertyId: z.string().uuid(),
  employment: z.literal("direct"),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  fullName: z.string().trim().min(1).max(200),
  userId: z.string().nullable(),
  active: z.boolean(),
  /** Null when no document was recorded. The full number is never part of any response. */
  documentType: z.enum(STAFF_DOCUMENT_TYPES).nullable(),
  /** Display form, for example ••••1234. Null when no document was recorded. */
  documentMasked: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const staffAssignmentSchema = z
  .object({
    id: z.string().uuid(),
    copropertyId: z.string().uuid(),
    staffId: z.string().uuid(),
    teamCode: z.enum(STAFF_TEAM_CODES),
    roleCode,
    supervisorStaffId: z.string().uuid().nullable(),
    validFrom: isoDate,
    validTo: isoDate.nullable(),
    status: z.enum(STAFF_ASSIGNMENT_STATUSES),
  })
  .refine((a) => a.validTo === null || a.validTo >= a.validFrom, {
    message: "validTo must be on or after validFrom",
    path: ["validTo"],
  });

/** Assignment written together with a new member (POST /v1/workforce/staff). The staff id comes from the member. */
export const newStaffAssignmentSchema = z
  .object({
    teamCode: z.enum(STAFF_TEAM_CODES),
    roleCode,
    supervisorStaffId: z.string().uuid().nullable().optional(),
    validFrom: isoDate,
  })
  .strict();

export const createStaffInputSchema = z
  .object({
    employment: z.literal("direct").default("direct"),
    countryCode: z.string().regex(/^[A-Z]{2}$/),
    fullName: z.string().trim().min(1).max(200),
    userId: z.string().min(1).max(200).nullable().optional(),
    document: staffDocumentInputSchema.optional(),
    assignment: newStaffAssignmentSchema.optional(),
  })
  .strict();

export const createAssignmentInputSchema = z
  .object({
    staffId: z.string().uuid(),
    teamCode: z.enum(STAFF_TEAM_CODES),
    roleCode,
    supervisorStaffId: z.string().uuid().nullable().optional(),
    validFrom: isoDate,
    validTo: isoDate.nullable().optional(),
  })
  .strict()
  .refine((a) => !a.validTo || a.validTo >= a.validFrom, {
    message: "validTo must be on or after validFrom",
    path: ["validTo"],
  });

// Event: staff.assignment.changed.v1 = domain.entity.action.vN (the format event_store_type_check requires).
export const STAFF_ASSIGNMENT_CHANGED_EVENT = "staff.assignment.changed.v1" as const;

export const staffAssignmentChangedPayloadSchema = z.object({
  staffId: z.string().uuid(),
  assignmentId: z.string().uuid(),
  roleCode,
  teamCode: z.enum(STAFF_TEAM_CODES),
  status: z.enum(STAFF_ASSIGNMENT_STATUSES),
});

// ---- Response bodies (what the handlers return and the web parses). Single source of truth. ----

/** A member with its assignments, as listed by GET /v1/workforce/staff. */
export const staffRowSchema = staffMemberSchema.extend({
  assignments: z.array(staffAssignmentSchema),
});

export const staffListResponseSchema = z.object({ items: z.array(staffRowSchema) });

/** GET /v1/workforce/teams: teams and the role catalog, both flat and both carrying copropertyId. */
export const staffCatalogResponseSchema = z.object({
  teams: z.array(staffTeamSchema),
  roles: z.array(staffRoleSchema),
});

/** POST /v1/workforce/staff: the member, plus its assignment when one was sent (null otherwise). */
export const createStaffResponseSchema = z.object({
  staff: staffMemberSchema,
  assignment: staffAssignmentSchema.nullable(),
});

/** POST /v1/workforce/staff/:id/assignments. */
export const createAssignmentResponseSchema = z.object({ assignment: staffAssignmentSchema });

export type StaffTeamDto = z.infer<typeof staffTeamSchema>;
export type StaffRoleDto = z.infer<typeof staffRoleSchema>;
export type StaffMemberDto = z.infer<typeof staffMemberSchema>;
export type StaffAssignmentDto = z.infer<typeof staffAssignmentSchema>;
export type StaffRowDto = z.infer<typeof staffRowSchema>;
export type StaffCatalogDto = z.infer<typeof staffCatalogResponseSchema>;
export type CreateStaffInput = z.infer<typeof createStaffInputSchema>;
export type CreateAssignmentInput = z.infer<typeof createAssignmentInputSchema>;
export type CreateStaffResponse = z.infer<typeof createStaffResponseSchema>;
export type StaffAssignmentChangedPayload = z.infer<typeof staffAssignmentChangedPayloadSchema>;
