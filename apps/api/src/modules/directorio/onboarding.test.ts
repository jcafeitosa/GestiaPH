// M1 CSV import rules (RN-5): parsing and per-row validation. No database involved.
import { describe, expect, test } from "bun:test";
import { parseCsv, parseUnitImport } from "./onboarding.ts";

describe("parseCsv", () => {
  test("handles quoted commas, doubled quotes and CRLF", () => {
    const records = parseCsv('unit_code,unit_type\r\n"A, 1","local ""sur"""\r\n');
    expect(records).toEqual([
      ["unit_code", "unit_type"],
      ["A, 1", 'local "sur"'],
    ]);
  });

  test("returns null for an unterminated quote", () => {
    expect(parseCsv('unit_code\n"abc')).toBeNull();
  });
});

describe("parseUnitImport", () => {
  test("accepts a valid file with optional columns absent", () => {
    const res = parseUnitImport("unit_code,unit_type\n101,apartamento\n102,local\n");
    expect(res.ok).toBe(true);
    if (!res.ok || !("rows" in res)) throw new Error("expected rows");
    expect(res.rows.map((r) => [r.row, r.unitCode, r.floor, r.areaM2])).toEqual([
      [2, "101", null, null],
      [3, "102", null, null],
    ]);
  });

  test("normalises area to two decimals and reads floor as integer", () => {
    const res = parseUnitImport("unit_code,unit_type,floor,area_m2\n101,apartamento,1,58.5\n");
    if (!res.ok || !("rows" in res)) throw new Error("expected rows");
    expect(res.rows[0]?.floor).toBe(1);
    expect(res.rows[0]?.areaM2).toBe("58.50");
  });

  test("keeps valid rows and reports every bad row in errors (#355)", () => {
    const res = parseUnitImport(
      "unit_code,unit_type,floor,area_m2\n101,apartamento,1,50\n,local,2,30\n103,,x,-1\n",
    );
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error("expected rows");
    expect(res.rows.map((r) => r.unitCode)).toEqual(["101"]);
    const fields = res.errors.map((e) => `${e.row}:${e.field}`);
    expect(fields).toEqual(["3:unit_code", "4:unit_type", "4:floor", "4:area_m2"]);
  });

  test("flags a code repeated inside the file on the later row and keeps the first (#355)", () => {
    const res = parseUnitImport("unit_code,unit_type\n101,apartamento\n101,local\n");
    if (!res.ok) throw new Error("expected rows");
    expect(res.rows.map((r) => [r.row, r.unitCode])).toEqual([[2, "101"]]);
    expect(res.errors).toEqual([
      { row: 3, field: "unit_code", message: "Código repetido en el archivo (fila 2)" },
    ]);
  });

  test("flags a row with the wrong number of cells", () => {
    const res = parseUnitImport("unit_code,unit_type\n101\n");
    if (res.ok || !("errors" in res)) throw new Error("expected row errors");
    expect(res.errors[0]?.row).toBe(2);
    expect(res.errors[0]?.field).toBe("*");
  });

  test("format errors: missing required column, unknown column, empty file, too many rows", () => {
    const missing = parseUnitImport("unit_code,floor\n101,1\n");
    expect(missing.ok).toBe(false);
    expect(missing.ok === false && "kind" in missing && missing.kind).toBe("format");

    const unknown = parseUnitImport("unit_code,unit_type,owner\n101,apartamento,x\n");
    expect(unknown.ok === false && "message" in unknown && unknown.message).toContain("owner");

    const empty = parseUnitImport("unit_code,unit_type\n");
    expect(empty.ok === false && "message" in empty && empty.message).toContain("no tiene filas");

    const header = Array.from({ length: 5001 }, (_, i) => `${i},apartamento`).join("\n");
    const tooMany = parseUnitImport(`unit_code,unit_type\n${header}\n`);
    expect(tooMany.ok === false && "message" in tooMany && tooMany.message).toContain("5000");
  });

  test("unit_type outside the catalogue and area at or above the column limit are row errors", () => {
    const res = parseUnitImport("unit_code,unit_type,area_m2\n101,garaje,50\n102,local,100000000\n");
    if (res.ok || !("errors" in res)) throw new Error("expected row errors");
    expect(res.errors.map((e) => `${e.row}:${e.field}`)).toEqual(["2:unit_type", "3:area_m2"]);
  });

  // #302: owners, residents and coefficients.
  test("reads owner, resident and coefficient columns", () => {
    const res = parseUnitImport(
      "unit_code,unit_type,coefficient,owner_document_type,owner_document,owner_name,owner_email,resident_document_type,resident_document,resident_name\n" +
        "101,apartamento,60.5,CC,10203040,Ana Pérez,ana@example.co,CE,55667788,Luis Gómez\n",
    );
    if (!res.ok || !("rows" in res)) throw new Error("expected rows");
    expect(res.rows[0]?.coefficient).toBe("60.5");
    expect(res.rows[0]?.owner).toEqual({
      documentType: "CC",
      documentNumber: "10203040",
      fullName: "Ana Pérez",
      email: "ana@example.co",
      phone: null,
    });
    expect(res.rows[0]?.resident?.documentType).toBe("CE");
    expect(res.rows[0]?.resident?.email).toBeNull();
  });

  test("owner group is all-or-nothing and document type is from the catalogue", () => {
    const missingName = parseUnitImport("unit_code,unit_type,owner_document\n101,apartamento,123\n");
    if (missingName.ok || !("errors" in missingName)) throw new Error("expected row errors");
    expect(missingName.errors.map((e) => e.field)).toContain("owner_name");

    const badType = parseUnitImport("unit_code,unit_type,owner_document_type,owner_document,owner_name\n101,apartamento,XX,123,Ana\n");
    if (badType.ok || !("errors" in badType)) throw new Error("expected row errors");
    expect(badType.errors.map((e) => e.field)).toContain("owner_document_type");
  });

  test("a coefficient file must carry the coefficient on every row and a valid decimal", () => {
    const partial = parseUnitImport("unit_code,unit_type,coefficient\n101,apartamento,50\n102,local,\n");
    if (!partial.ok) throw new Error("expected rows");
    expect(partial.rows.map((r) => r.unitCode)).toEqual(["101"]);
    expect(partial.errors).toEqual([
      { row: 3, field: "coefficient", message: "Falta el coeficiente: si una fila lo trae, todas deben traerlo" },
    ]);

    const invalid = parseUnitImport("unit_code,unit_type,coefficient\n101,apartamento,-5\n102,local,abc\n");
    if (invalid.ok || !("errors" in invalid)) throw new Error("expected row errors");
    expect(invalid.errors.map((e) => `${e.row}:${e.field}`)).toEqual(["2:coefficient", "3:coefficient"]);
  });
});
