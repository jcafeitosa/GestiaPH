import {
  isValidStaffDocumentNumber,
  normalizeStaffDocumentNumber,
  type StaffAssignmentDto,
  type StaffRoleDto,
  type StaffTeamDto,
  type CreateStaffInput,
} from "@gestiaph/contracts/staff";
import type { Tone } from "@/lib/status-tones.ts";
import { isCalendarDate } from "@/lib/format.ts";
import { personalEs, type PersonalFormErrorKey } from "@/locales/es-CO/personal.ts";
import type { StaffRow } from "./api.ts";

const BOGOTA_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today as AAAA-MM-DD in the copropiedad's timezone (Colombia). */
export function todayInBogota(now: Date = new Date()): string {
  return BOGOTA_DATE.format(now);
}

/** The assignment in force on `today`: active, started, not yet ended; the latest validFrom wins. */
export function currentAssignment(assignments: readonly StaffAssignmentDto[], today: string): StaffAssignmentDto | null {
  const inForce = assignments.filter(
    (a) => a.status === "active" && a.validFrom <= today && (a.validTo === null || a.validTo >= today),
  );
  return [...inForce].sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0] ?? null;
}

/**
 * An assignment can be finalized only while it is active, still open (no validTo) and already started
 * (validFrom on or before `today`, the copropiedad's calendar day). Future assignments are cancelled, not ended.
 */
export function canFinishAssignment(assignment: StaffAssignmentDto, today: string): boolean {
  return assignment.status === "active" && assignment.validTo === null && assignment.validFrom <= today;
}

export function assignmentTone(status: StaffAssignmentDto["status"]): Tone {
  if (status === "active") return "success";
  if (status === "suspended") return "warning";
  return "neutral";
}

export function teamLabel(team: Pick<StaffTeamDto, "teamCode" | "nameEs"> | string): string {
  if (typeof team === "string") return personalEs.teams[team as keyof typeof personalEs.teams] ?? team;
  return team.nameEs ?? personalEs.teams[team.teamCode];
}

/** Catalog name when the copropiedad defined one; otherwise the roleCode, readable. */
export function roleLabel(roles: readonly StaffRoleDto[], roleCode: string): string {
  const role = roles.find((r) => r.roleCode === roleCode);
  if (role?.nameEs) return role.nameEs;
  const readable = roleCode.replaceAll("_", " ");
  return readable.charAt(0).toUpperCase() + readable.slice(1);
}

export function rolesForTeam(roles: readonly StaffRoleDto[], teamCode: string): StaffRoleDto[] {
  return roles.filter((r) => r.teamCode === teamCode);
}

export function supervisorLabel(staff: readonly StaffRow[], supervisorStaffId: string | null): string {
  if (!supervisorStaffId) return personalEs.noSupervisor;
  return staff.find((s) => s.id === supervisorStaffId)?.fullName ?? personalEs.noSupervisor;
}

export type StaffListItem = {
  id: string;
  fullName: string;
  /** "CC ••••4050" or null. The number itself is never in the UI. */
  document: string | null;
  employment: string;
  team: string | null;
  role: string | null;
  supervisor: string | null;
  validFrom: string | null;
  status: StaffAssignmentDto["status"] | null;
};

export function toListItem(
  row: StaffRow,
  staff: readonly StaffRow[],
  roles: readonly StaffRoleDto[],
  today: string,
): StaffListItem {
  const current = currentAssignment(row.assignments, today);
  return {
    id: row.id,
    fullName: row.fullName,
    document: documentLabel(row),
    employment: personalEs.employment[row.employment],
    team: current ? teamLabel(current.teamCode) : null,
    role: current ? roleLabel(roles, current.roleCode) : null,
    supervisor: current ? supervisorLabel(staff, current.supervisorStaffId) : null,
    validFrom: current?.validFrom ?? null,
    status: current?.status ?? null,
  };
}

/** Type and mask of the document, for lists and the ficha. Null when none was recorded. */
export function documentLabel(row: Pick<StaffRow, "documentType" | "documentMasked">): string | null {
  if (!row.documentType || !row.documentMasked) return null;
  return `${row.documentType} ${row.documentMasked}`;
}

export function documentTypeLabel(type: string): string {
  return personalEs.documentTypes[type as keyof typeof personalEs.documentTypes] ?? type;
}

export type NewStaffValues = {
  fullName: string;
  countryCode: string;
  /** Empty when no document is recorded. Type and number are both given or both empty. */
  documentType: string;
  documentNumber: string;
  teamCode: string;
  roleCode: string;
  supervisorStaffId: string;
  validFrom: string;
};

export type NewStaffErrors = Partial<Record<PersonalFormErrorKey, true>>;

export function validateNewStaff(values: NewStaffValues): NewStaffErrors {
  const errors: NewStaffErrors = {};
  const name = values.fullName.trim();
  if (name.length < 1 || name.length > 200) errors.fullName = true;
  if (!/^[A-Z]{2}$/.test(values.countryCode)) errors.countryCode = true;
  const number = values.documentNumber.trim();
  if (values.documentType && !number) errors.documentNumber = true;
  if (number && !values.documentType) errors.documentType = true;
  if (number && !isValidStaffDocumentNumber(normalizeStaffDocumentNumber(number))) errors.documentNumber = true;
  if (!values.teamCode) errors.teamCode = true;
  if (!values.roleCode) errors.roleCode = true;
  if (!isCalendarDate(values.validFrom)) errors.validFrom = true;
  return errors;
}

/** The whole form in one payload: the member plus its first assignment (POST /v1/workforce/staff). */
export function buildCreateStaffInput(values: NewStaffValues): CreateStaffInput {
  const number = values.documentNumber.trim();
  return {
    employment: "direct",
    countryCode: values.countryCode,
    fullName: values.fullName.trim(),
    ...(values.documentType && number
      ? {
          document: {
            type: values.documentType as NonNullable<CreateStaffInput["document"]>["type"],
            number: normalizeStaffDocumentNumber(number),
          },
        }
      : {}),
    assignment: {
      teamCode: values.teamCode as NonNullable<CreateStaffInput["assignment"]>["teamCode"],
      roleCode: values.roleCode,
      supervisorStaffId: values.supervisorStaffId || null,
      validFrom: values.validFrom,
    },
  };
}
