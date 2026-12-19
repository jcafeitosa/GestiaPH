import { z } from "zod";

// Contracts for the directorio (units, persons, coefficients, onboarding imports), the on-call contacts and the wifi
// routes. Shapes mirror the handlers in apps/api/src/modules/{directorio,oncall,wifi}: snake_case where the handler reads
// or writes snake_case (directorio request bodies), camelCase where the service returns the Drizzle row or a camelCase
// DTO (rows, oncall, wifi).

const ISO_DATE_RE = /^(?!0000-)\d{4}-\d{2}-\d{2}$/;
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Round trip rejects 2030-02-31 and similar.
function isCalendarDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const isoDateSchema = z.string().regex(ISO_DATE_RE).refine(isCalendarDate, "Fecha inválida (YYYY-MM-DD)");

// ---------------------------------------------------------------------------------------------------------------------
// Directorio: units, persons, coefficients, onboarding imports
// ---------------------------------------------------------------------------------------------------------------------

/** Unit kinds accepted by isUnitType (modules/directorio/onboarding.ts). */
export const unitTypeSchema = z.enum(["apartamento", "casa", "local", "parqueadero", "deposito"]);

const unitFloorSchema = z.number().int().min(-10).max(200);

/** area_m2 as the handler reads it: a JSON number, plain decimal with at most 2 places, > 0 and < 100000000. */
const unitAreaSchema = z
  .number()
  .gt(0)
  .lt(100_000_000)
  .refine((n) => /^\d+(\.\d{1,2})?$/.test(String(n)), "Área con hasta 2 decimales (punto)");

export const unitSchema = z.object({
  id: z.uuid(),
  copropertyId: z.uuid(),
  countryCode: z.string().length(2),
  unitCode: z.string(),
  unitType: unitTypeSchema,
  kindCode: z.string(),
  floor: z.number().int().nullable(),
  nodeId: z.uuid().nullable(),
  areaM2: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const unitsListQuerySchema = z.object({
  limit: z
    .string()
    .regex(/^0*(?:[1-9]|[1-9]\d|100)$/)
    .optional()
    .describe("Page size, 1 to 100. Default 50."),
  offset: z.string().regex(/^\d+$/).optional().describe("Rows to skip. Default 0."),
});

export const unitsListSchema = z.object({
  units: z.array(unitSchema),
  limit: z.number().int(),
  offset: z.number().int(),
});

export const unitCreateBodySchema = z.object({
  unit_code: z.string().trim().min(1).max(200),
  unit_type: unitTypeSchema,
  floor: unitFloorSchema.nullish(),
  area_m2: unitAreaSchema.nullish(),
});

/** Partial update. Coefficient is not accepted here: it changes only through a new coefficient version (RN-3). */
export const unitPatchBodySchema = z
  .object({
    unit_code: z.string().trim().min(1).max(200).optional(),
    unit_type: unitTypeSchema.optional(),
    floor: unitFloorSchema.nullable().optional(),
    area_m2: unitAreaSchema.nullable().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Enviar al menos un campo");

export const unitResponseSchema = z.object({ unit: unitSchema });

/** Full person row: returned to admin_ph only. */
export const personSchema = z.object({
  id: z.uuid(),
  copropertyId: z.uuid(),
  countryCode: z.string().length(2),
  documentType: z.string(),
  documentNumber: z.string(),
  userId: z.string().nullable(),
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  createdAt: z.string(),
});

/** Director view: contact fields (email, phone, userId) are removed. */
export const personDirectorSchema = z.object({
  id: z.uuid(),
  copropertyId: z.uuid(),
  countryCode: z.string().length(2),
  documentType: z.string(),
  documentNumber: z.string(),
  fullName: z.string(),
  createdAt: z.string(),
});

/** Council and other readers: only id and name. */
export const personNameSchema = z.object({
  id: z.uuid(),
  fullName: z.string(),
});

export const personsListQuerySchema = unitsListQuerySchema;

export const personsListSchema = z.object({
  persons: z.array(z.union([personSchema, personDirectorSchema, personNameSchema])),
  limit: z.number().int(),
  offset: z.number().int(),
});

const optionalEmailSchema = z.union([
  z.literal(""),
  z
    .string()
    .trim()
    .max(200)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
]);

export const personCreateBodySchema = z.object({
  document_type: z.string().trim().min(1).max(32),
  document_number: z.string().trim().min(1).max(32),
  full_name: z.string().trim().min(1).max(200),
  email: optionalEmailSchema.nullish(),
  phone: z.union([z.literal(""), z.string().trim().min(1).max(32)]).nullish(),
});

export const personResponseSchema = z.object({ person: personSchema });

/**
 * POST /v1/onboarding/imports sends the file, not JSON: CSV text (text/csv) or an .xlsx workbook
 * (application/vnd.openxmlformats-officedocument.spreadsheetml.sheet). This schema documents the CSV text only.
 */
export const onboardingImportBodySchema = z
  .string()
  .min(1)
  .max(1024 * 1024)
  .describe(
    "CSV text (text/csv) or .xlsx (spreadsheetml), first sheet. Header: unit_code,unit_type required; floor, area_m2, coefficient, owner_* and resident_* optional. Max 1 MiB, 5000 rows.",
  );

/** One refused line of an import (RN-5): `line` is the file line (the header is line 1), `field` the column or "*". */
export const onboardingImportFailedLineSchema = z.object({
  line: z.number().int(),
  field: z.string(),
  reason: z.string(),
});

/**
 * 201 body of POST /v1/onboarding/imports, and the dry-run body (`?dry_run=true`, which also carries `dry_run` and
 * `coefficient_version`). All or nothing: a file with any refused line answers 422 and writes nothing, so `failed`
 * is always empty here.
 */
export const onboardingImportResponseSchema = z.object({
  inserted: z.number().int(),
  updated: z.number().int(),
  failed: z.array(onboardingImportFailedLineSchema).max(0),
  persons: z.number().int(),
  memberships: z.number().int(),
  coefficient_version_id: z.uuid().nullable(),
  coefficient_sum: z.string().nullable(),
});

export const onboardingImportDryRunResponseSchema = onboardingImportResponseSchema.extend({
  dry_run: z.literal(true),
  coefficient_version: z.number().int().nullable(),
});

/**
 * 422 body of a refused import (`import_rows_invalid`): every refused line, with its column and message. Nothing was
 * written. The es-CO message is in the error catalogue.
 */
export const onboardingImportRejectedSchema = z.object({
  error: z.literal("import_rows_invalid"),
  errors: z.array(z.object({ row: z.number().int(), field: z.string(), message: z.string() })),
});

/**
 * 422 body of an .xlsx whose archive expands past a ceiling (`import_archive_too_large`: 10 MiB, 1000 entries, or a
 * worksheet that reaches past row 10,000 or column 256). No line report: nothing was read. Nothing was written. The
 * es-CO message is in the error catalogue (web locale directorio-unidades, errors.codes). The OpenAPI catalogue has no error-response slot, so this schema is not in
 * openapi.json.
 */
export const onboardingImportArchiveTooLargeSchema = z.object({
  error: z.literal("import_archive_too_large"),
});

export const coefficientVersionSchema = z.object({
  id: z.uuid(),
  copropertyId: z.uuid(),
  countryCode: z.string().length(2),
  version: z.number().int().positive(),
  validFrom: isoDateSchema,
  validTo: isoDateSchema.nullable(),
  status: z.enum(["draft", "published", "superseded"]),
});

export const coefficientCurrentSchema = z.object({
  version: coefficientVersionSchema,
  sum: z.string(),
  values: z.array(z.object({ unitId: z.uuid(), value: z.string() })),
});

const COEFFICIENT_VALUE_RE = /^\d{1,4}(\.\d{1,6})?$/;

export const coefficientVersionCreateBodySchema = z.object({
  valid_from: isoDateSchema,
  values: z
    .array(
      z.object({
        unit_id: z.string().regex(UUID_V4_RE),
        value: z.union([
          z.string().regex(COEFFICIENT_VALUE_RE),
          z.number().refine((n) => COEFFICIENT_VALUE_RE.test(String(n)), "Valor decimal (máx. 6 decimales)"),
        ]),
      }),
    )
    .min(1)
    .max(5000)
    .refine((values) => new Set(values.map((v) => v.unit_id)).size === values.length, "unit_id repetido en values"),
});

// ---------------------------------------------------------------------------------------------------------------------
// On-call contacts (modules/oncall)
// ---------------------------------------------------------------------------------------------------------------------

const ONCALL_PHONE_RE = /^\+?[0-9 ()-]{5,40}$/;

export const oncallContactSchema = z.object({
  id: z.uuid(),
  copropertyId: z.uuid(),
  fullName: z.string(),
  phone: z.string(),
  schedule: z.string(),
  escalationOrder: z.number().int().min(1).max(10),
  updatedAt: z.string(),
});

export const oncallContactsListSchema = z.object({ contacts: z.array(oncallContactSchema) });

export const oncallContactResponseSchema = z.object({ contact: oncallContactSchema });

export const oncallContactCreateBodySchema = z.object({
  fullName: z.string().trim().min(1).max(200),
  phone: z.string().trim().min(1).max(40).regex(ONCALL_PHONE_RE),
  schedule: z.string().trim().min(1).max(200),
  escalationOrder: z.number().int().min(1).max(10),
});

export const oncallContactPatchBodySchema = z
  .object({
    fullName: z.string().trim().min(1).max(200).optional(),
    phone: z.string().trim().min(1).max(40).regex(ONCALL_PHONE_RE).optional(),
    schedule: z.string().trim().min(1).max(200).optional(),
    escalationOrder: z.number().int().min(1).max(10).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Enviar al menos un campo");

/** DELETE answers 204 with no body. z.never() is the empty-body marker (z.undefined() cannot be emitted as JSON Schema). */
export const oncallContactDeleteResponseSchema = z.never();

// ---------------------------------------------------------------------------------------------------------------------
// Wifi: resident credentials, guest password, RADIUS authorize (modules/wifi)
// ---------------------------------------------------------------------------------------------------------------------

const WIFI_USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
// Mirror of COMMON_PASSWORDS in modules/wifi/validate.ts (short list; keep both in sync).
const WIFI_COMMON_PASSWORDS = [
  "123456789012",
  "password1234",
  "contraseña1234",
  "qwertyuiop12",
  "administrador",
  "copropiedad12",
];

const residentPasswordSchema = z
  .string()
  .min(12)
  .max(128)
  .refine((p) => p === p.trim(), "La contraseña no puede empezar ni terminar con espacios")
  .refine((p) => !WIFI_COMMON_PASSWORDS.includes(p.toLowerCase()), "Contraseña demasiado común");

export const wifiCredentialSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  status: z.enum(["active", "revoked"]),
  createdAt: z.string(),
  rotatedAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
});

export const wifiCredentialsListSchema = z.object({ credentials: z.array(wifiCredentialSchema) });

export const wifiCredentialResponseSchema = z.object({ credential: wifiCredentialSchema });

export const wifiCredentialCreateBodySchema = z.object({
  username: z.string().trim().toLowerCase().regex(WIFI_USERNAME_RE),
  password: residentPasswordSchema,
});

export const wifiPasswordChangeBodySchema = z.object({
  password: residentPasswordSchema,
});

export const guestPasswordSchema = z.object({
  guest: z.object({
    username: z.literal("gest"),
    // RF-180 (#452): 12 chars (~59 bits over the 31-char alphabet); was 8 (~39 bits).
    password: z.string().length(12),
    dateKey: isoDateSchema,
    validUntil: z.string(),
    timeZone: z.string(),
  }),
});

