/** PQRS type codes — see docs/product/matriz-pqrs-tipos-plazos.md */

export type RoutedModule = "M5" | "M11" | "M21" | "M25" | "M33";

const PQRS_TYPES = [
  "PQRS-PET",
  "PQRS-QUE",
  "PQRS-REC",
  "PQRS-SUG",
  "PQRS-DEN",
  "PQRS-ACC",
  "PQRS-PAG",
  "PQRS-ASM",
  "PQRS-DAT",
] as const;

/** Absent or non-string code defaults to PQRS-PET; an unknown string code returns null. */
export function normalizePqrsTypeCode(raw: unknown): string | null {
  if (typeof raw !== "string") return "PQRS-PET";
  const code = raw.trim().toUpperCase();
  return PQRS_TYPES.find((t) => t === code) ?? null;
}

export function routeForPqrsType(typeCode: string): RoutedModule {
  return typeCode === "PQRS-DEN" ? "M25" : "M5";
}

/**
 * Keywords suggesting maintenance OT after PQRS (es-CO).
 * "gas" and "sst" are whole words: as substrings they match "gastos" and "gasolina".
 */
export function suggestsWorkOrderFromSubject(subject: string): boolean {
  return /(ascensor|filtrac|fuga|agua|aire|mantenimiento|aver[ií]a|el[eé]ctric|\bgas\b|\bsst\b)/i.test(
    subject,
  );
}
