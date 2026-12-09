import { describe, expect, test } from "bun:test";
import { normalizePqrsTypeCode, suggestsWorkOrderFromSubject } from "./routing.ts";

describe("normalizePqrsTypeCode", () => {
  test("absent, null and numeric codes default to PQRS-PET", () => {
    expect(normalizePqrsTypeCode(undefined)).toBe("PQRS-PET");
    expect(normalizePqrsTypeCode(null)).toBe("PQRS-PET");
    expect(normalizePqrsTypeCode(42)).toBe("PQRS-PET");
  });

  test("known code is normalized; unknown string code returns null", () => {
    expect(normalizePqrsTypeCode(" pqrs-dat ")).toBe("PQRS-DAT");
    expect(normalizePqrsTypeCode("PQRS-XYZ")).toBeNull();
  });
});

describe("suggestsWorkOrderFromSubject", () => {
  test("matches maintenance keywords", () => {
    expect(suggestsWorkOrderFromSubject("Fuga de gas en el piso 3")).toBe(true);
    expect(suggestsWorkOrderFromSubject("Filtración de agua en ascensor")).toBe(true);
    expect(suggestsWorkOrderFromSubject("Problema SST en obra")).toBe(true);
  });

  test("does not match 'gas' inside 'gastos' or 'gasolina'", () => {
    expect(suggestsWorkOrderFromSubject("Cuestiono los gastos de administración")).toBe(false);
    expect(suggestsWorkOrderFromSubject("Cobro de gasolina del parqueadero")).toBe(false);
  });
});
