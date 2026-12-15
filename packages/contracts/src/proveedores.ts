import { z } from "zod";

// M24 proveedores, slice 1: vendors and contracts. Shapes match apps/api/src/modules/proveedores/handlers.ts.
// Money is amount_minor (integer, minor units of `currency`). Never a decimal string, never a float (RN-6).

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");
const optionalText = (max: number) => z.string().max(max).nullable().optional();

export const vendorStatusSchema = z.enum(["active", "suspended", "blocked"]);

/** POST /v1/coproperties/:coproperty_id/vendors. Requires an Idempotency-Key header (8 to 128 characters). */
export const vendorCreateBodySchema = z.strictObject({
  tax_id_type: z.string().trim().min(1).max(10),
  tax_id: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(80),
  contact_name: optionalText(200),
  contact_email: optionalText(254),
  contact_phone: optionalText(40),
});

/**
 * PATCH /v1/coproperties/:coproperty_id/vendors/:vendor_id. Every key is optional; at least one is required.
 * tax_id and tax_id_type are not patchable (answered 422 tax_id_immutable before this schema runs).
 * status_reason is required by the server when status becomes suspended or blocked.
 */
export const vendorPatchBodySchema = z
  .strictObject({
    name: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().min(1).max(80).optional(),
    contact_name: optionalText(200),
    contact_email: optionalText(254),
    contact_phone: optionalText(40),
    status: vendorStatusSchema.optional(),
    status_reason: z.string().max(500).nullable().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: "at least one field is required" });

/**
 * POST /v1/coproperties/:coproperty_id/vendors/:vendor_id/unblock. Requires an Idempotency-Key header (8 to 128 characters).
 * blocked -> active only (CEO 2026-12-11). reason is mandatory and non-empty after trimming, at most 500 characters.
 */
export const vendorUnblockBodySchema = z.strictObject({
  reason: z.string().trim().min(1).max(500),
});

export const vendorSchema = z.object({
  id: z.string().uuid(),
  coproperty_id: z.string().uuid(),
  country_code: z.string().length(2),
  tax_id_type: z.string(),
  tax_id: z.string(),
  name: z.string(),
  category: z.string(),
  contact_name: z.string().nullable(),
  contact_email: z.string().nullable(),
  contact_phone: z.string().nullable(),
  status: vendorStatusSchema,
  status_reason: z.string().nullable(),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});

export const vendorCreateResponseSchema = z.object({ vendor: vendorSchema });
export const vendorListResponseSchema = z.object({ items: z.array(vendorSchema) });

/** GET /v1/coproperties/:coproperty_id/vendors query. limit 1 to 100, default 50. */
export const vendorListQuerySchema = z.object({
  status: vendorStatusSchema.optional(),
  category: z.string().trim().min(1).max(80).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

/** POST /v1/coproperties/:coproperty_id/vendors/:vendor_id/contracts. Requires an Idempotency-Key header. */
export const contractCreateBodySchema = z.strictObject({
  starts_on: isoDate,
  ends_on: isoDate,
  amount_minor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  sla_text: optionalText(2000),
  document_ref: optionalText(200),
});

export const contractSchema = z.object({
  id: z.string().uuid(),
  coproperty_id: z.string().uuid(),
  country_code: z.string().length(2),
  vendor_id: z.string().uuid(),
  starts_on: isoDate,
  ends_on: isoDate,
  sla_text: z.string().nullable(),
  amount_minor: z.number().int().nonnegative(),
  currency: z.string().length(3),
  document_ref: z.string().nullable(),
  status: z.enum(["vigente", "vencido", "terminado"]),
  created_at: z.string().datetime({ offset: true }),
});

export const contractCreateResponseSchema = z.object({ contract: contractSchema });
export const contractListResponseSchema = z.object({ items: z.array(contractSchema) });
