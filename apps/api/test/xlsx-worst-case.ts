// Fixtures for the .xlsx ceilings (src/modules/directorio/xlsx-archive.ts), built in memory.
import { strToU8, zipSync } from "fflate";

export const MiB = 1024 * 1024;

/** Rows the import accepts (MAX_IMPORT_ROWS, onboarding.ts). */
export const WORST_ROWS = 5000;

/** The 15 columns the import reads (onboarding.ts OPTIONAL_HEADERS plus the two required ones). */
export const IMPORT_HEADERS = [
  "unit_code",
  "unit_type",
  "floor",
  "area_m2",
  "coefficient",
  "owner_document_type",
  "owner_document",
  "owner_name",
  "owner_email",
  "owner_phone",
  "resident_document_type",
  "resident_document",
  "resident_name",
  "resident_email",
  "resident_phone",
] as const;

const PKG = "http://schemas.openxmlformats.org/package/2006/content-types";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const RELS = "http://schemas.openxmlformats.org/package/2006/relationships";
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const SHEET_OPEN = `${XML_HEAD}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>`;
const SHEET_CLOSE = "</sheetData></worksheet>";

/** The parts every workbook needs besides the sheet itself. */
function workbookParts(): Record<string, Uint8Array> {
  return {
    "[Content_Types].xml": strToU8(
      `${XML_HEAD}<Types xmlns="${PKG}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `${XML_HEAD}<Relationships xmlns="${RELS}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `${XML_HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="Hoja1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `${XML_HEAD}<Relationships xmlns="${RELS}"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    ),
  };
}

/** Builds the .xlsx from a sheet's XML body (the part between <sheetData> and </sheetData>). */
export function workbookZip(sheetData: string | Uint8Array, level: 0 | 9 = 9): Uint8Array {
  const body = typeof sheetData === "string" ? strToU8(sheetData) : sheetData;
  const head = strToU8(SHEET_OPEN);
  const tail = strToU8(SHEET_CLOSE);
  const sheet = new Uint8Array(head.length + body.length + tail.length);
  sheet.set(head, 0);
  sheet.set(body, head.length);
  sheet.set(tail, head.length + body.length);
  return zipSync({ ...workbookParts(), "xl/worksheets/sheet1.xml": sheet }, { level });
}

/** Cell text as Excel writes it in an inline string: & < > escaped. */
const escapeXml = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function cell(col: number, row: number, value: string): string {
  return `<c r="${String.fromCharCode(65 + col)}${row}" t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;
}

/**
 * The largest legitimate row the import accepts, in every text field at its validator maximum (after trim): unit_code
 * 200, owner and resident name 200, documents 40, e-mail 320, phone 40, and the numeric columns at their longest. Every
 * text character is "&", the one that XML escapes to five bytes, so the sheet is as large as Excel can write for these
 * values. The unit codes are unique. Coefficients are on every row, so the file passes the all-or-none rule.
 */
export function worstValidSheetData(rows = WORST_ROWS): string {
  const out: string[] = [`<row r="1">${IMPORT_HEADERS.map((h, c) => cell(c, 1, h)).join("")}</row>`];
  const amp = (n: number) => "&".repeat(n);
  for (let r = 2; r <= rows + 1; r++) {
    const values = [
      `${String(r).padStart(4, "0")}${amp(196)}`,
      "parqueadero",
      "200",
      "99999999.99",
      "100.000000",
      "PPT",
      amp(40),
      amp(200),
      `${amp(319)}@`,
      amp(40),
      "PPT",
      amp(40),
      amp(200),
      `${amp(319)}@`,
      amp(40),
    ];
    out.push(`<row r="${r}">${values.map((v, c) => cell(c, r, v)).join("")}</row>`);
  }
  return out.join("");
}

/** The worst legitimate upload as a .xlsx file (see worstValidSheetData). */
export function worstValidWorkbook(rows = WORST_ROWS): Uint8Array {
  return workbookZip(worstValidSheetData(rows));
}

/**
 * A workbook whose sheet is `sheetBytes` of whitespace inside sheetData: a few hundred kilobytes on disk, `sheetBytes`
 * once inflated. It has no rows, so it is a zip bomb and not a valid import.
 */
export function whitespaceBombWorkbook(sheetBytes: number): Uint8Array {
  return workbookZip(new Uint8Array(sheetBytes).fill(0x20));
}

/**
 * A workbook that inflates to exactly `targetBytes` in all its entries: the worst valid sheet, padded with whitespace
 * between rows to the target. The cost of a file that sits on the ceiling, with the same rows as the worst case.
 */
export function workbookAtSize(targetBytes: number, rows = WORST_ROWS): Uint8Array {
  const data = strToU8(worstValidSheetData(rows));
  const head = strToU8(SHEET_OPEN);
  const tail = strToU8(SHEET_CLOSE);
  const parts = workbookParts();
  const fixed = Object.values(parts).reduce((n, part) => n + part.byteLength, 0);
  const pad = targetBytes - fixed - head.length - tail.length - data.length;
  if (pad < 0) throw new Error(`target ${targetBytes} is below the worst valid sheet (${data.length + head.length + tail.length + fixed})`);
  return workbookZip(concat(data, new Uint8Array(pad).fill(0x20)));
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}
