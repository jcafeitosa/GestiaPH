import { ApiError, apiGetParsed, apiPatch, apiPost } from "@/api/client";
import { coefficientCurrentSchema, unitsListSchema } from "@gestiaph/contracts/directorio";
import { directorioUnidadesEs } from "@/locales/es-CO/directorio-unidades";

// Mirrors isUnitType in apps/api/src/modules/directorio/onboarding.ts. "casa" is the house type of a casas condominio.
export const UNIT_TYPES = ["apartamento", "casa", "local", "parqueadero", "deposito"] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

export type Unit = {
  id: string;
  copropertyId: string;
  countryCode: string;
  unitCode: string;
  unitType: UnitType;
  floor: number | null;
  areaM2: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CoefficientVersion = {
  id: string;
  copropertyId: string;
  countryCode: string;
  version: number;
  validFrom: string;
  validTo: string | null;
  status: "draft" | "published" | "superseded";
};

export type CoefficientValue = { unitId: string; value: string };

export type CoefficientCurrent = {
  version: CoefficientVersion;
  sum: string;
  values: CoefficientValue[];
};

export type UnitInput = {
  unit_code: string;
  unit_type: UnitType;
  floor?: number | null;
  area_m2?: number | null;
};

export type UnitPatch = Partial<UnitInput>;

export type CoefficientVersionInput = {
  valid_from: string;
  values: { unit_id: string; value: string }[];
};

/** Server caps the page size at 100 (`MAX_LIMIT`). */
const UNIT_PAGE_SIZE = 100;

function fetchUnitPage(offset: number) {
  return apiGetParsed(`/v1/units?limit=${UNIT_PAGE_SIZE}&offset=${offset}`, unitsListSchema);
}

/** Pages through every unit of the active coproperty, ordered by unitCode. */
export async function fetchAllUnits(): Promise<Unit[]> {
  const all: Unit[] = [];
  for (let offset = 0; ; offset += UNIT_PAGE_SIZE) {
    const page = await fetchUnitPage(offset);
    all.push(...page.units);
    if (page.units.length < UNIT_PAGE_SIZE) return all;
  }
}

export function unitsQueryKey(copropertyId: string | null) {
  return ["directorio", "units", copropertyId] as const;
}

export async function createUnit(input: UnitInput): Promise<Unit> {
  const res = await apiPost<{ unit: Unit }>("/v1/units", input);
  return res.unit;
}

export async function updateUnit(id: string, patch: UnitPatch): Promise<Unit> {
  const res = await apiPatch<{ unit: Unit }>(`/v1/units/${id}`, patch);
  return res.unit;
}

/** Resolves to `null` while no version is published (404 `coefficients_not_published`). */
export async function fetchCurrentCoefficients(): Promise<CoefficientCurrent | null> {
  try {
    return await apiGetParsed("/v1/coefficients/current", coefficientCurrentSchema);
  } catch (error) {
    if (error instanceof ApiError && error.code === "coefficients_not_published") return null;
    throw error;
  }
}

export function createCoefficientVersion(input: CoefficientVersionInput): Promise<CoefficientVersion> {
  return apiPost<CoefficientVersion>("/v1/coefficients/versions", input);
}

export function publishCoefficientVersion(id: string): Promise<CoefficientVersion> {
  return apiPost<CoefficientVersion>(`/v1/coefficients/versions/${id}/publish`);
}

const codeMessages: Record<string, string> = directorioUnidadesEs.errors.codes;

/** Directorio error copy: 403 first, then the code's message, then the caller's fallback. */
export function directorioErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  if (error.status === 403) return directorioUnidadesEs.errors.forbidden;
  const message: string | undefined = error.code ? codeMessages[error.code] : undefined;
  return message ?? fallback;
}
