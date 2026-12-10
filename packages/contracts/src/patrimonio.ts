import { z } from "zod";

// M23 patrimonio y activos (apps/api/src/modules/patrimonio). Enum values mirror ASSET_CATEGORIES and ASSET_STATUSES in the
// API schema. Responses are the views the service returns. Value fields appear only for callers with the value capability,
// always labelled `referencial`: this module never returns a depreciation or a book value (M23 RN-5, D-4, D-5).
// Money units: every `*_minor` field is an integer in centavos of COP (pesos x 100). The API sends and receives centavos;
// the web divides by 100 to display and multiplies by 100 when it submits a form. Never whole pesos.

export const patrimonioCategorySchema = z.enum([
  "vertical_transport",
  "hvac",
  "electrical",
  "hydraulic",
  "pumping",
  "furniture",
  "security_cctv",
  "fencing",
  "gym_equipment",
  "other",
]);

export const patrimonioStatusSchema = z.enum(["operational", "in_maintenance", "out_of_service", "decommissioned"]);

export const patrimonioValueSchema = z.object({
  label: z.literal("referencial"),
  valueRefMinor: z.number().int().nonnegative().nullable().describe("Centavos of COP (pesos x 100)."),
  acquisitionValueMinor: z.number().int().nonnegative().nullable().describe("Centavos of COP (pesos x 100)."),
  usefulLifeMonths: z.number().int().positive().nullable(),
  currencyCode: z.string().length(3).nullable(),
});

export const patrimonioAssetSchema = z.object({
  id: z.string(),
  assetCode: z.string(),
  name: z.string(),
  category: patrimonioCategorySchema,
  locationZone: z.string(),
  installDate: z.string().nullable(),
  warrantyUntil: z.string().nullable(),
  status: patrimonioStatusSchema,
  responsibleStaffId: z.string().nullable(),
  vendorId: z.string().nullable(),
  statusChangedAt: z.string(),
  decommissionedAt: z.string().nullable(),
  decommissionReason: z.string().nullable(),
  decommissionCouncilApprovalId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  value: patrimonioValueSchema.optional().describe("Present only for callers allowed to see values (admin_ph, accountant)."),
});

export const patrimonioAssetSummarySchema = z.object({
  id: z.string(),
  assetCode: z.string(),
  name: z.string(),
  status: patrimonioStatusSchema,
  warrantyUntil: z.string().nullable(),
  statusChangedAt: z.string(),
});

export const patrimonioPagingQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const patrimonioAssetsQuerySchema = patrimonioPagingQuerySchema.extend({
  category: patrimonioCategorySchema.optional(),
  status: patrimonioStatusSchema.optional(),
});

/** POST /v1/patrimonio/assets. Dates are ISO yyyy-mm-dd; `*_minor` values are integers in centavos of COP (pesos x 100). */
export const patrimonioCreateBodySchema = z.object({
  asset_code: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9-]{1,31}$/).describe("Unique per coproperty. Stored in upper case, for example ASC-T1-01."),
  name: z.string().min(1).max(120),
  category: patrimonioCategorySchema,
  location_zone: z.string().min(1).max(120).describe("Tower, basement, floor or common zone."),
  install_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  warranty_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  acquisition_value_minor: z.number().int().nonnegative().nullable().optional().describe("Centavos of COP (pesos x 100). 150000000 is $1.500.000,00."),
  useful_life_months: z.number().int().min(1).max(1200).nullable().optional(),
  value_ref_minor: z.number().int().nonnegative().nullable().optional().describe("Centavos of COP (pesos x 100). 150000000 is $1.500.000,00."),
  responsible_staff_id: z.string().uuid().nullable().optional(),
  vendor_id: z.string().uuid().nullable().optional(),
});

/** PATCH /v1/patrimonio/assets/:id. Send only the keys to change. staff may send `status` only. Null clears an optional field. */
export const patrimonioPatchBodySchema = z
  .object({
    name: z.string().min(1).max(120).optional(),
    category: patrimonioCategorySchema.optional(),
    location_zone: z.string().min(1).max(120).optional(),
    install_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    warranty_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    acquisition_value_minor: z.number().int().nonnegative().nullable().optional().describe("Centavos of COP (pesos x 100)."),
    useful_life_months: z.number().int().min(1).max(1200).nullable().optional(),
    value_ref_minor: z.number().int().nonnegative().nullable().optional().describe("Centavos of COP (pesos x 100)."),
    responsible_staff_id: z.string().uuid().nullable().optional(),
    vendor_id: z.string().uuid().nullable().optional(),
    status: z.enum(["operational", "in_maintenance", "out_of_service"]).optional().describe("Decommission has its own route."),
  })
  .describe("At least one field is required.");

export const patrimonioDecommissionBodySchema = z.object({
  reason: z.string().min(3).max(500),
  council_approval_id: z
    .string()
    .min(1)
    .max(64)
    .optional()
    .describe("Optional council confirmation: an approved M36 approval of this coproperty (D-3)."),
});

export const patrimonioActivityEntrySchema = z.object({
  id: z.string(),
  changeType: z.enum(["create", "status", "location", "responsible", "value", "record", "decommission"]),
  fieldName: z.string().nullable(),
  fromValue: z.string().nullable(),
  toValue: z.string().nullable(),
  actorUserId: z.string(),
  createdAt: z.string(),
});

export const patrimonioWorkLinkSchema = z.object({
  id: z.string(),
  workTaskId: z.string(),
  title: z.string(),
  status: z.string(),
  priority: z.string(),
  dueAt: z.string().nullable(),
  linkedAt: z.string(),
});

export const patrimonioWorkLinkBodySchema = z.object({
  work_task_id: z.string().min(1).max(64).describe("Id of an M11 work task of this coproperty."),
});

export const patrimonioDocumentLinkSchema = z.object({
  id: z.string(),
  documentAssetId: z.string().describe("Id of an M16 document asset. The document itself stays in M16."),
  linkedAt: z.string(),
});

export const patrimonioDocumentLinkBodySchema = z.object({
  document_asset_id: z.string().uuid(),
});

export const patrimonioAssetResponseSchema = z.object({ asset: patrimonioAssetSchema });

export const patrimonioAssetsListSchema = z.object({
  items: z.array(patrimonioAssetSchema),
  total: z.number().int().nonnegative(),
});

export const patrimonioActivityListSchema = z.object({
  items: z.array(patrimonioActivityEntrySchema),
  total: z.number().int().nonnegative(),
});

export const patrimonioWorkLinksListSchema = z.object({
  items: z.array(patrimonioWorkLinkSchema),
  total: z.number().int().nonnegative(),
});

export const patrimonioWorkLinkResponseSchema = z.object({ link: patrimonioWorkLinkSchema });

/** Body of POST .../work-orders/:link_id/unlink: none. The route acts on the path ids; the body is ignored. */
export const patrimonioEmptyBodySchema = z.object({}).describe("No fields. The route acts on the path ids; send {}.");

/** POST .../work-orders/:link_id/unlink. Soft: the link stays in the history with `unlinkedAt`; the M11 task is untouched. */
export const patrimonioWorkUnlinkResponseSchema = z.object({
  link: z.object({ id: z.string(), workTaskId: z.string(), unlinkedAt: z.string() }),
});

export const patrimonioDocumentLinksListSchema = z.object({
  items: z.array(patrimonioDocumentLinkSchema),
  total: z.number().int().nonnegative(),
});

export const patrimonioDocumentLinkResponseSchema = z.object({ link: patrimonioDocumentLinkSchema });

export const patrimonioDocumentUnlinkResponseSchema = z.object({
  link: z.object({ id: z.string(), documentAssetId: z.string(), unlinkedAt: z.string() }),
});

export const patrimonioInventoryExportSchema = z.object({
  fileName: z.literal("patrimonio-inventario.csv"),
  contentType: z.literal("text/csv"),
  count: z.number().int().nonnegative(),
  includesValue: z.boolean(),
  csv: z
    .string()
    .describe(
      "RFC 4180 CSV with a header row. Formula-like cells are prefixed with an apostrophe. Value columns (*_minor) are centavos of COP (pesos x 100).",
    ),
});

export const patrimonioAlertsSchema = z.object({
  warranty: z.array(patrimonioAssetSummarySchema).describe("Warranty ends within 60 days (D-10)."),
  recurringMaintenance: z.array(patrimonioAssetSummarySchema).describe("In maintenance with 3 or more entries in the last 12 months (D-10)."),
  outOfService: z.array(patrimonioAssetSummarySchema),
});

export const patrimonioSummaryReportSchema = z.object({
  generatedAt: z.string(),
  byStatus: z.object({
    operational: z.number().int().nonnegative(),
    in_maintenance: z.number().int().nonnegative(),
    out_of_service: z.number().int().nonnegative(),
    decommissioned: z.number().int().nonnegative(),
  }),
  byCategory: z.record(z.string(), z.number().int().nonnegative()),
  outOfServiceCount: z.number().int().nonnegative(),
  valueReferential: z.array(
    z.object({
      currencyCode: z.string(),
      assetCount: z.number().int().nonnegative(),
      totalValueRefMinor: z.number().int().nonnegative().describe("Centavos of COP (pesos x 100)."),
      label: z.literal("referencial"),
    }),
  ),
});
