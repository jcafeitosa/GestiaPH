/**
 * Vendor input rules for M24 (RN-2, RN-9). Pure: builds on the status and tax-id rules in vendors.ts.
 *
 * A new vendor is always `active` (the persisted enum is active | suspended | blocked, spec §5 in English naming).
 * Status changes go through planVendorStatusChange, so the transition table lives in one place.
 */
import {
  ProveedoresRuleError,
  VENDOR_STATUS,
  planVendorStatusChange,
  validateTaxIdentity,
  type VendorStatus,
  type VendorStatusChange,
} from "./vendors.ts";

const MAX_NAME_LENGTH = 200;
const MAX_CATEGORY_LENGTH = 80;
const MAX_CONTACT_LENGTH = 200;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface VendorCreateInput {
  taxIdType: string;
  taxId: string;
  name: string;
  category: string;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
}

export interface VendorCreatePlan {
  taxIdType: string;
  taxId: string;
  name: string;
  category: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  status: typeof VENDOR_STATUS.ACTIVE;
}

function requiredText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") throw new ProveedoresRuleError("INVALID_INPUT", `${label} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length === 0) throw new ProveedoresRuleError("INVALID_INPUT", `${label} is required`);
  if (trimmed.length > max) throw new ProveedoresRuleError("INVALID_INPUT", `${label} is longer than ${max} characters`);
  return trimmed;
}

function optionalText(value: unknown, label: string, max: number): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new ProveedoresRuleError("INVALID_INPUT", `${label} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > max) throw new ProveedoresRuleError("INVALID_INPUT", `${label} is longer than ${max} characters`);
  return trimmed;
}

function optionalEmail(value: unknown): string | null {
  const email = optionalText(value, "contact_email", MAX_CONTACT_LENGTH);
  if (email !== null && !EMAIL_SHAPE.test(email)) {
    throw new ProveedoresRuleError("INVALID_INPUT", "contact_email has an invalid shape");
  }
  return email;
}

/** Validates a new vendor. `allowedTaxIdTypes` comes from the country pack (RN-2); an unknown type is refused. */
export function planVendorCreate(input: VendorCreateInput, allowedTaxIdTypes: readonly string[]): VendorCreatePlan {
  const identity = validateTaxIdentity({ taxIdType: input.taxIdType, taxId: input.taxId }, allowedTaxIdTypes);
  return {
    taxIdType: identity.taxIdType,
    taxId: identity.taxId,
    name: requiredText(input.name, "name", MAX_NAME_LENGTH),
    category: requiredText(input.category, "category", MAX_CATEGORY_LENGTH),
    contactName: optionalText(input.contactName, "contact_name", MAX_CONTACT_LENGTH),
    contactEmail: optionalEmail(input.contactEmail),
    contactPhone: optionalText(input.contactPhone, "contact_phone", 40),
    status: VENDOR_STATUS.ACTIVE,
  };
}

export interface VendorPatchInput {
  name?: string;
  category?: string;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  status?: VendorStatus;
  statusReason?: string | null;
}

export interface VendorPatchPlan {
  /** Columns to write. Absent keys are left as they are. */
  fields: {
    name?: string;
    category?: string;
    contactName?: string | null;
    contactEmail?: string | null;
    contactPhone?: string | null;
  };
  /** Set when the patch changes the status. Carries the reason required by RN-9 (null for `active`). */
  statusChange: VendorStatusChange | null;
  /** The status the vendor had before the patch. */
  previousStatus: VendorStatus;
}

/**
 * Plans a PATCH on a vendor. The status transition is checked against the current status (RN-9); a status change to
 * suspended or blocked needs a reason. Tax identity is not patchable (the route refuses it before this function).
 */
export function planVendorPatch(current: { status: string }, patch: VendorPatchInput): VendorPatchPlan {
  const fields: VendorPatchPlan["fields"] = {};
  if (patch.name !== undefined) fields.name = requiredText(patch.name, "name", MAX_NAME_LENGTH);
  if (patch.category !== undefined) fields.category = requiredText(patch.category, "category", MAX_CATEGORY_LENGTH);
  if (patch.contactName !== undefined) fields.contactName = optionalText(patch.contactName, "contact_name", MAX_CONTACT_LENGTH);
  if (patch.contactEmail !== undefined) fields.contactEmail = optionalEmail(patch.contactEmail);
  if (patch.contactPhone !== undefined) fields.contactPhone = optionalText(patch.contactPhone, "contact_phone", 40);

  let statusChange: VendorStatusChange | null = null;
  if (patch.status !== undefined) {
    statusChange = planVendorStatusChange({
      from: current.status,
      to: patch.status,
      reason: patch.statusReason ?? null,
    });
  } else if (patch.statusReason !== undefined && patch.statusReason !== null) {
    throw new ProveedoresRuleError("INVALID_INPUT", "status_reason is only accepted with a status change");
  }
  return {
    fields,
    statusChange,
    previousStatus: current.status as VendorStatus,
  };
}
