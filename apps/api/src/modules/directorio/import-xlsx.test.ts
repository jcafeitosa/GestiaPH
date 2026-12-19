// M1 unit import from .xlsx (D3, spec US-2 / RN-5): the workbook is read and checked by the same rules as the CSV.
// Fixtures are built in memory with fflate, so no binary file is committed. No database involved.
import { describe, expect, test } from "bun:test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { workbookZip } from "../../../test/xlsx-worst-case.ts";
import { isXlsxBytes, parseImportBody, parseUnitXlsx, XLSX_CONTENT_TYPE } from "./import-xlsx.ts";
import { parseUnitImport, parseUnitRecords } from "./onboarding.ts";
import { MAX_XLSX_UNCOMPRESSED_BYTES } from "./xlsx-archive.ts";

const SPREADSHEET_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG_NS = "http://schemas.openxmlformats.org/package/2006/content-types";
const REL_PKG_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** One cell: text as an inline string, a number as a number, a serial date (style 1 = date format). */
type Cell = string | number | { date: number } | null;

function cellXml(ref: string, value: Cell): string {
  if (value === null || value === "") return "";
  if (typeof value === "number") return `<c r="${ref}"><v>${value}</v></c>`;
  if (typeof value === "object") return `<c r="${ref}" s="1"><v>${value.date}</v></c>`;
  return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;
}

/** Builds a minimal .xlsx whose first sheet holds `rows`. Row numbers are the array positions, starting at 1. */
function workbook(rows: Cell[][]): Uint8Array {
  const columnName = (index: number) => String.fromCharCode(65 + index);
  const sheetRows = rows
    .map((cells, r) => {
      const body = cells.map((value, c) => cellXml(`${columnName(c)}${r + 1}`, value)).join("");
      return `<row r="${r + 1}">${body}</row>`;
    })
    .join("");
  return zipSync({
    "[Content_Types].xml": strToU8(
      `${XML_HEAD}<Types xmlns="${PKG_NS}">` +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        "</Types>",
    ),
    "_rels/.rels": strToU8(
      `${XML_HEAD}<Relationships xmlns="${REL_PKG_NS}"><Relationship Id="rId1" Type="${REL_NS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `${XML_HEAD}<workbook xmlns="${SPREADSHEET_NS}" xmlns:r="${REL_NS}"><sheets><sheet name="Unidades" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `${XML_HEAD}<Relationships xmlns="${REL_PKG_NS}">` +
        `<Relationship Id="rId1" Type="${REL_NS}/worksheet" Target="worksheets/sheet1.xml"/>` +
        `<Relationship Id="rId2" Type="${REL_NS}/styles" Target="styles.xml"/>` +
        "</Relationships>",
    ),
    "xl/styles.xml": strToU8(
      `${XML_HEAD}<styleSheet xmlns="${SPREADSHEET_NS}"><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      `${XML_HEAD}<worksheet xmlns="${SPREADSHEET_NS}"><sheetData>${sheetRows}</sheetData></worksheet>`,
    ),
  });
}

describe("parseUnitXlsx", () => {
  test("reads the first sheet and yields the same rows as the equivalent CSV", async () => {
    const bytes = workbook([
      ["unit_code", "unit_type", "floor", "area_m2"],
      ["101", "apartamento", 1, 58.5],
      [201, "local", null, null],
    ]);
    const xlsx = await parseUnitXlsx(bytes);
    const csv = parseUnitImport("unit_code,unit_type,floor,area_m2\n101,apartamento,1,58.5\n201,local,,\n");
    expect(xlsx).toEqual(csv);
    if (!xlsx.ok || !("rows" in xlsx)) throw new Error("expected rows");
    expect(xlsx.rows.map((r) => [r.row, r.unitCode, r.floor, r.areaM2])).toEqual([
      [2, "101", 1, "58.50"],
      [3, "201", null, null],
    ]);
  });

  test("one bad row refuses the whole workbook: no row is returned, and the report names the spreadsheet line", async () => {
    // Row 3 is blank and skipped, but it keeps its place: the bad unit sits on spreadsheet row 4.
    const bytes = workbook([
      ["unit_code", "unit_type"],
      ["101", "apartamento"],
      [null, null],
      ["102", "garaje"],
    ]);
    const res = await parseUnitXlsx(bytes);
    expect(res.ok).toBe(false);
    if (res.ok || !("errors" in res)) throw new Error("expected row errors");
    expect(res.errors).toEqual([
      { row: 4, field: "unit_type", message: "Tipo de unidad debe ser apartamento, casa, local, parqueadero o deposito" },
    ]);
  });

  test("the columns are checked before anything is read as data: a missing required column is a format error", async () => {
    const res = await parseUnitXlsx(workbook([["codigo", "tipo"], ["X", "casa"]]));
    expect(res).toEqual({ ok: false, kind: "format", message: "Falta la columna unit_code" });
  });

  test("an unknown column is a format error, and trailing blank header cells do not count as columns", async () => {
    const unknown = await parseUnitXlsx(workbook([["unit_code", "unit_type", "owner"], ["101", "casa", "x"]]));
    expect(unknown).toEqual({ ok: false, kind: "format", message: "Columnas no reconocidas: owner" });

    const trailingBlank = await parseUnitXlsx(workbook([["unit_code", "unit_type", null], ["101", "casa", null]]));
    expect(trailingBlank.ok).toBe(true);
  });

  test("a date typed in Excel is refused as a cell, not read as text", async () => {
    const res = await parseUnitXlsx(workbook([["unit_code", "unit_type"], [{ date: 46000 }, "casa"]]));
    expect(res.ok).toBe(false);
    if (res.ok || !("errors" in res)) throw new Error("expected row errors");
    expect(res.errors).toContainEqual({
      row: 2,
      field: "unit_code",
      message: "Celda con fecha: escriba el valor como texto o número",
    });
  });

  test("a workbook with no data rows is a format error", async () => {
    expect(await parseUnitXlsx(workbook([["unit_code", "unit_type"]]))).toEqual({
      ok: false,
      kind: "format",
      message: "El archivo no tiene filas de datos",
    });
    expect(await parseUnitXlsx(workbook([[null, null]]))).toEqual({
      ok: false,
      kind: "format",
      message: "El archivo está vacío",
    });
  });

  test("bytes that are not an .xlsx workbook are a format error, not a crash", async () => {
    const res = await parseUnitXlsx(new TextEncoder().encode("unit_code,unit_type\n101,casa\n"));
    expect(res).toEqual({ ok: false, kind: "format", message: "El archivo no es un .xlsx válido" });
  });
});

describe("parseUnitXlsx: legacy .xls bytes sent as xlsx", () => {
  test("an OLE2 (.xls) body gets the legacy-format message, before the archive check reads it as a broken .xlsx", async () => {
    const ole = new Uint8Array(512);
    ole.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    let reads = 0;
    const res = await parseUnitXlsx(ole, async () => {
      reads += 1;
      throw new Error("the reader must not see a .xls body");
    });
    expect(res).toEqual({
      ok: false,
      kind: "format",
      message: "El formato .xls no es compatible: guarde el archivo como .xlsx o .csv",
    });
    expect(reads).toBe(0);
  });
});

describe("parseUnitXlsx: zip bomb ceiling", () => {
  test("an archive that inflates past the ceiling is refused as a limit, and the sheet reader is never called", async () => {
    const bomb = zipSync({ "xl/worksheets/sheet1.xml": new Uint8Array(MAX_XLSX_UNCOMPRESSED_BYTES + 1024 * 1024) }, { level: 9 });
    let reads = 0;
    const res = await parseUnitXlsx(bomb, async () => {
      reads += 1;
      throw new Error("the reader must not see a refused archive");
    });
    expect(res).toEqual({ ok: false, kind: "limit" });
    expect(reads).toBe(0);
  });

  test("a workbook of several thousand rows within the ceiling is read in full", async () => {
    const rows: Cell[][] = [["unit_code", "unit_type"]];
    for (let i = 0; i < 2000; i++) rows.push([String(1000 + i), "casa"]);
    const res = await parseUnitXlsx(workbook(rows));
    if (!res.ok || !("rows" in res)) throw new Error("expected rows");
    expect(res.rows).toHaveLength(2000);
    expect(res.rows[1999]?.unitCode).toBe("2999");
  });
});

describe("parseUnitXlsx: hostile XML", () => {
  const text = (address: string, value: string) => `<c r="${address}" t="inlineStr"><is><t>${value}</t></is></c>`;
  const HEADER = `<row r="1">${text("A1", "unit_code")}${text("B1", "unit_type")}</row>`;
  const unitRow = (code: string) => `<row r="2">${text("A2", code)}${text("B2", "casa")}</row>`;
  const invalidFile = { ok: false, kind: "format", message: "El archivo no es un .xlsx válido" } as const;

  /** The same workbook with a DOCTYPE in front of its worksheet. */
  function withDoctype(bytes: Uint8Array, doctype: string): Uint8Array {
    const entries = unzipSync(bytes);
    const sheet = strFromU8(entries["xl/worksheets/sheet1.xml"] ?? new Uint8Array());
    return zipSync({ ...entries, "xl/worksheets/sheet1.xml": strToU8(sheet.replace("?>", `?>${doctype}`)) });
  }

  test.each([
    ["an external entity", `<!DOCTYPE d [<!ENTITY x SYSTEM "file:///etc/passwd">]>`],
    ["a nested entity", `<!DOCTYPE d [<!ENTITY y "AAAAAAAAAA"><!ENTITY x "&y;&y;&y;&y;&y;&y;&y;&y;&y;&y;">]>`],
  ])("%s is never expanded: the reference stays literal text", async (_name, doctype) => {
    const res = await parseUnitXlsx(withDoctype(workbookZip(HEADER + unitRow("&x;")), doctype));
    expect(res).toMatchObject({ ok: true, rows: [{ unitCode: "&x;" }] });
  });

  test.each([
    ["an unclosed tag", `${HEADER}<row r="2"><c`],
    ["mismatched nesting", HEADER + "<a>".repeat(1000)],
    ["an invalid character reference", HEADER + unitRow("1&#0;2")],
    ["a cell address that is not one", `${HEADER}<row r="2"><c r="__proto__"><v>1</v></c></row>`],
  ])("%s is a format error, not a crash", async (_name, sheetData) => {
    expect(await parseUnitXlsx(workbookZip(sheetData))).toEqual(invalidFile);
  });

  test("a small file that addresses a far row or column is refused before the reader sees it", async () => {
    for (const address of ["A9999999", "XFD2"]) {
      const bytes = workbookZip(`${HEADER}<row r="${address.replace(/\D/g, "")}"><c r="${address}"><v>1</v></c></row>`);
      const res = await parseUnitXlsx(bytes, () => Promise.reject(new Error("the reader must not run")));
      expect(res).toEqual({ ok: false, kind: "limit" });
    }
  });

  test("a cell text past the cut is refused, and never shortened into a valid value", async () => {
    const res = await parseUnitXlsx(workbookZip(HEADER + unitRow(`A${" ".repeat(5000)}B`)));
    expect(res).toMatchObject({ ok: false, kind: "rows", errors: [{ row: 2, field: "unit_code" }] });
  });

  test("a NUL escaped the way Excel does it refuses the row", async () => {
    const res = await parseUnitXlsx(workbookZip(HEADER + unitRow("1_x0000_2")));
    expect(res).toEqual({
      ok: false,
      kind: "rows",
      errors: [{ row: 2, field: "unit_code", message: "La celda tiene caracteres no permitidos" }],
    });
  });
});

describe("isXlsxBytes", () => {
  test("recognises the zip signature of a workbook and rejects CSV text", () => {
    expect(isXlsxBytes(workbook([["unit_code", "unit_type"]]))).toBe(true);
    expect(isXlsxBytes(new TextEncoder().encode("unit_code,unit_type"))).toBe(false);
  });
});

describe("parseUnitRecords", () => {
  test("refuses cells that carry a date and keeps the rest of the record", () => {
    const res = parseUnitRecords(["unit_code", "unit_type"], [{ line: 2, cells: ["101", "casa"], dateCells: [1] }]);
    expect(res.ok).toBe(false);
    if (res.ok || !("errors" in res)) throw new Error("expected row errors");
    expect(res.errors.map((e) => `${e.row}:${e.field}`)).toEqual(["2:unit_type"]);
  });
});

describe("parseImportBody", () => {
  const csvBytes = (text: string) => new TextEncoder().encode(text);

  test("workbook bytes are read as xlsx even when sent as text/csv", async () => {
    const res = await parseImportBody(workbook([["unit_code", "unit_type"], ["101", "casa"]]), "text/csv");
    expect(res).toEqual(parseUnitImport("unit_code,unit_type\n101,casa\n"));
  });

  test("a CSV file with a UTF-8 byte order mark (Excel export) still reads its first column", async () => {
    const res = await parseImportBody(csvBytes("\uFEFFunit_code,unit_type\n101,casa\n"), "text/csv; charset=utf-8");
    expect(res.ok).toBe(true);
    if (!res.ok || !("rows" in res)) throw new Error("expected rows");
    expect(res.rows.map((r) => r.unitCode)).toEqual(["101"]);
  });

  test("CSV bytes sent with the xlsx Content-Type are a format error, not a crash", async () => {
    const res = await parseImportBody(csvBytes("unit_code,unit_type\n101,casa\n"), XLSX_CONTENT_TYPE);
    expect(res).toEqual({ ok: false, kind: "format", message: "El archivo no es un .xlsx válido" });
  });
});
