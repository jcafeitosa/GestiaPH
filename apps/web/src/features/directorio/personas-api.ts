import { ApiError, apiGet, apiPost, apiPostText, errorMessage } from "@/api/client.ts";
import { directorioPersonasEs } from "@/locales/es-CO/directorio-personas.ts";

export const PERSONS_PAGE_SIZE = 50;
export const MAX_IMPORT_BYTES = 1024 * 1024;

/** Fields present depend on the caller's read level: admin sees all, director a subset, consejo only id and fullName. */
export type PersonView = {
  id: string;
  fullName: string;
  copropertyId?: string;
  countryCode?: string;
  documentType?: string;
  documentNumber?: string;
  email?: string | null;
  phone?: string | null;
  createdAt?: string;
};

export type CreatePersonInput = {
  documentType: string;
  documentNumber: string;
  fullName: string;
  email?: string;
  phone?: string;
};

export const personasQueryRoot = ["directorio", "personas"] as const;

export function personasQueryKey(copropertyId: string, offset: number) {
  return [...personasQueryRoot, copropertyId, offset] as const;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function malformed(resource: string): Error {
  return new Error(`malformed ${resource} response`);
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function optionalNullableString(value: unknown): string | null | undefined {
  if (value === null) return null;
  return typeof value === "string" ? value : undefined;
}

function toPersonView(value: unknown): PersonView {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.fullName !== "string") {
    throw malformed("person");
  }
  return {
    id: value.id,
    fullName: value.fullName,
    copropertyId: optionalString(value.copropertyId),
    countryCode: optionalString(value.countryCode),
    documentType: optionalString(value.documentType),
    documentNumber: optionalString(value.documentNumber),
    email: optionalNullableString(value.email),
    phone: optionalNullableString(value.phone),
    createdAt: optionalString(value.createdAt),
  };
}

/** GET /v1/persons. The response has no total, so callers page by full-page detection. */
export async function listPersons(params: { limit: number; offset: number }): Promise<PersonView[]> {
  const raw: unknown = await apiGet(`/v1/persons?limit=${params.limit}&offset=${params.offset}`);
  if (!isRecord(raw) || !Array.isArray(raw.persons)) throw malformed("persons");
  return raw.persons.map(toPersonView);
}

/** POST /v1/persons (admin only). Body is snake_case; empty optional fields are omitted. */
export async function createPerson(input: CreatePersonInput): Promise<PersonView> {
  const body = {
    document_type: input.documentType,
    document_number: input.documentNumber,
    full_name: input.fullName,
    ...(input.email ? { email: input.email } : {}),
    ...(input.phone ? { phone: input.phone } : {}),
  };
  const raw: unknown = await apiPost("/v1/persons", body);
  if (!isRecord(raw)) throw malformed("person");
  return toPersonView(raw.person);
}

/** POST /v1/onboarding/imports (admin only). Sends the raw CSV text and returns the inserted unit count. */
export async function importUnitsCsv(csv: File | string): Promise<number> {
  const text = typeof csv === "string" ? csv : await csv.text();
  const raw: unknown = await apiPostText("/v1/onboarding/imports", text, "text/csv");
  if (!isRecord(raw) || typeof raw.inserted !== "number") throw malformed("import");
  return raw.inserted;
}

export type ImportRowError = { row: number; field: string; message: string };

/**
 * Row-level errors from a rejected unit import (`import_rows_invalid`), read from the parsed
 * body that ApiError.details carries. Returns [] for any other failure.
 */
export function importRowErrors(error: unknown): ImportRowError[] {
  if (!(error instanceof ApiError) || error.code !== "import_rows_invalid") return [];
  if (!isRecord(error.details) || !Array.isArray(error.details.errors)) return [];
  return error.details.errors.flatMap((item: unknown): ImportRowError[] => {
    if (!isRecord(item)) return [];
    const { row, field, message } = item;
    if (typeof row !== "number" || typeof field !== "string" || typeof message !== "string") return [];
    return [{ row, field, message }];
  });
}

/**
 * User-facing message for a failed request. 403 and 501 get their own copy; code overrides win
 * over the shared map; anything else falls back to the shared error text.
 */
export function personasErrorMessage(error: unknown, overrides: Record<string, string> = {}): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return directorioPersonasEs.states.forbidden;
    if (error.status === 501) return directorioPersonasEs.states.notAvailable;
    if (error.code !== undefined) {
      const override = overrides[error.code];
      if (override) return override;
      const known: Record<string, string> = directorioPersonasEs.errors;
      const mapped = known[error.code];
      if (mapped) return mapped;
    }
  }
  return errorMessage(error);
}
