/** PQRS type codes — see docs/product/matriz-pqrs-tipos-plazos.md */

export type RoutedModule = "M5" | "M11" | "M21" | "M25" | "M33";

const PQRS_TYPES = new Set([
  "PQRS-PET",
  "PQRS-QUE",
  "PQRS-REC",
  "PQRS-SUG",
  "PQRS-DEN",
  "PQRS-ACC",
  "PQRS-PAG",
  "PQRS-ASM",
  "PQRS-DAT",
]);

export function normalizePqrsTypeCode(raw: string | undefined): string {
  const code = (raw ?? "PQRS-PET").trim().toUpperCase();
  return PQRS_TYPES.has(code) ? code : "PQRS-PET";
}

export function routeForPqrsType(typeCode: string): RoutedModule {
  switch (typeCode) {
    case "PQRS-DEN":
      return "M25";
    case "PQRS-ACC":
      return "M5";
    default:
      return "M5";
  }
}

/** Keywords suggesting maintenance OT after PQRS (es-CO). */
export function suggestsWorkOrderFromSubject(subject: string): boolean {
  const s = subject.toLowerCase();
  return /(ascensor|filtrac|fuga|agua|aire|mantenimiento|aver[ií]a|el[eé]ctric|gas|sst)/i.test(
    s,
  );
}