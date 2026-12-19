// xlsx reader for the unit import (D3, spec M1 US-2). Reads the first sheet and hands its records to the same
// validator the CSV reader uses, so both formats produce the same column checks and the same row report.
import {
  InvalidInputError,
  readSheet,
  type SheetData,
} from "read-excel-file/universal-single-thread";
import { type ImportRecord, type ParseResult, parseUnitImport, parseUnitRecords } from "./onboarding.ts";
import { checkXlsxArchive } from "./xlsx-archive.ts";

/** Every .xlsx file is a zip container: it starts with "PK" 0x03 0x04. */
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04] as const;

/** Content-Type of an .xlsx upload. */
export const XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** True when the body is a zip container, whatever Content-Type the client sent. */
export function isXlsxBytes(bytes: Uint8Array): boolean {
  return ZIP_MAGIC.every((byte, i) => bytes[i] === byte);
}

/**
 * Reader for an import upload: xlsx when the Content-Type says so or the bytes are a zip container, CSV text otherwise.
 * TextDecoder drops a leading UTF-8 byte order mark, which Excel writes into CSV exports.
 */
export function parseImportBody(bytes: Uint8Array, contentType: string | null): Promise<ParseResult> {
  const declaredXlsx = (contentType ?? "").toLowerCase().startsWith(XLSX_CONTENT_TYPE);
  if (declaredXlsx || isXlsxBytes(bytes)) return parseUnitXlsx(bytes);
  return Promise.resolve(parseUnitImport(new TextDecoder().decode(bytes)));
}

const INVALID_FILE = "El archivo no es un .xlsx válido";
const LEGACY_XLS = "El formato .xls no es compatible: guarde el archivo como .xlsx o .csv";
/** OLE2 compound-file signature of a legacy .xls (the same bytes read-excel-file refuses as XLS_FILE_NOT_SUPPORTED). */
const OLE2_MAGIC = [0xd0, 0xcf, 0x11, 0xe0] as const;

function isLegacyXlsBytes(bytes: Uint8Array): boolean {
  return OLE2_MAGIC.every((byte, i) => bytes[i] === byte);
}

/**
 * Message for a file the reader refused. The reader works on bytes in memory only, so every throw means the workbook is
 * unreadable: besides its own error classes it throws plain Error for malformed XML and bad cell addresses.
 */
function readErrorMessage(err: unknown): string {
  if (err instanceof InvalidInputError) {
    if (err.code === "XLS_FILE_NOT_SUPPORTED") return LEGACY_XLS;
    if (err.code === "NO_DATA") return "El archivo no tiene datos";
  }
  return INVALID_FILE;
}

/**
 * Longest cell text handed to the validator. Every field maximum is below it (320, the e-mail). A cut text ends in "…", so
 * trimming cannot shorten it back to a value that would pass. Without the cut, thousands of cells that share one multi-megabyte string would each be copied by the validator.
 */
const MAX_CELL_TEXT = 1000;

/** A cell as the validator reads it: text, with numbers in their plain form. Dates are flagged by the caller. */
function cellText(value: unknown): string {
  if (typeof value === "string") return value.length > MAX_CELL_TEXT ? `${value.slice(0, MAX_CELL_TEXT)}…` : value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

/** A cell is blank when it is empty or whitespace-only text. Dates are never blank. */
function isBlank(value: unknown): boolean {
  if (value instanceof Date) return false;
  return value === null || value === undefined || (typeof value === "string" && value.trim() === "");
}

/** Reads a workbook's sheets. Injectable so tests can show that a refused archive never reaches the reader. */
export type SheetReader = (bytes: Uint8Array) => Promise<SheetData>;

/**
 * Parses the first sheet of an .xlsx file. The archive is checked against the zip bomb ceiling first, and the reader
 * only sees bytes that pass. Blank rows are skipped but keep their spreadsheet line number, so the report matches the
 * row the user sees in Excel. Trailing blank header columns are dropped.
 */
export async function parseUnitXlsx(bytes: Uint8Array, read: SheetReader = readSheet): Promise<ParseResult> {
  if (isLegacyXlsBytes(bytes)) return { ok: false, kind: "format", message: LEGACY_XLS };
  const archive = checkXlsxArchive(bytes);
  if (!archive.ok) {
    if (archive.reason === "limit") return { ok: false, kind: "limit" };
    return { ok: false, kind: "format", message: INVALID_FILE };
  }
  let sheet: SheetData;
  try {
    sheet = await read(bytes);
  } catch (err) {
    return { ok: false, kind: "format", message: readErrorMessage(err) };
  }

  const lines = sheet.map((cells, index) => ({ line: index + 1, cells }));
  const nonBlank = lines.filter(({ cells }) => cells.some((value) => !isBlank(value)));
  const [headerLine, ...dataLines] = nonBlank;
  if (!headerLine) return { ok: false, kind: "format", message: "El archivo está vacío" };

  const headerWidth = headerLine.cells.reduce<number>((width, value, index) => (isBlank(value) ? width : index + 1), 0);
  const header = headerLine.cells.slice(0, headerWidth).map(cellText);

  const data: ImportRecord[] = dataLines.map(({ line, cells }) => {
    const lastFilled = cells.reduce<number>((last, value, index) => (isBlank(value) ? last : index + 1), 0);
    const width = Math.max(headerWidth, lastFilled);
    const dateCells: number[] = [];
    const texts = Array.from({ length: width }, (_, index) => {
      const value = cells[index];
      if (value instanceof Date) dateCells.push(index);
      return cellText(value);
    });
    return dateCells.length > 0 ? { line, cells: texts, dateCells } : { line, cells: texts };
  });

  return parseUnitRecords(header, data);
}
