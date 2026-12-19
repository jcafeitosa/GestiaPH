// Unit inventory import (spec M1 RN-5): the CSV and xlsx readers share one validator. Pure: no I/O, so every rule is testable without a database.
import type { CreateUnitInput, ImportPersonInput } from "./service.ts";

export const MAX_IMPORT_ROWS = 5000;
/**
 * area_m2 exclusive upper bound: numeric(10,2) stores at most 99,999,999.99.
 * parseAreaM2 applies it to CSV rows and JSON bodies; the service keeps a guard for direct callers.
 */
export const MAX_AREA_M2 = 100_000_000;
const AREA_PATTERN = /^\d+(\.\d{1,2})?$/;
/** Canonical area_m2 rule: plain decimal, at most 2 places, > 0 and < MAX_AREA_M2. Returns the stored 2-decimal string or null. */
export function parseAreaM2(raw: string): string | null {
  if (!AREA_PATTERN.test(raw)) return null;
  const n = Number(raw);
  if (n <= 0 || n >= MAX_AREA_M2) return null;
  return n.toFixed(2);
}
const UNIT_TYPES: readonly string[] = ["apartamento", "casa", "local", "parqueadero", "deposito"];
export function isUnitType(value: string): boolean {
  return UNIT_TYPES.includes(value);
}
const MAX_TEXT = 200;
const REQUIRED_HEADERS = ["unit_code", "unit_type"] as const;
/**
 * Optional columns (#302): floor/area, one participation coefficient per unit, and the owner / resident
 * identity of each unit. The person columns are grouped by prefix: document type, document, name, e-mail, phone.
 */
const OPTIONAL_HEADERS = [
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

/** Document types accepted for imported owners and residents (same family as the workforce catalogue). */
export const IMPORT_DOCUMENT_TYPES = ["CC", "CE", "NIT", "PA", "TI", "PPT"] as const;

const COEFFICIENT_PATTERN = /^\d{1,3}(\.\d{1,6})?$/;
const MAX_DOCUMENT = 40;
const MAX_EMAIL = 320;
const MAX_PHONE = 40;
const MAX_PERSON_NAME = 200;

/** Participation coefficient: decimal with at most 6 places, strictly positive. Returns the stored string or null. */
export function parseCoefficient(raw: string): string | null {
  if (!COEFFICIENT_PATTERN.test(raw)) return null;
  const n = Number(raw);
  if (!(n > 0) || n > 100) return null;
  return raw;
}

export type RowError = { row: number; field: string; message: string };

export type ParsedUnitRow = CreateUnitInput & {
  row: number;
  owner: ImportPersonInput | null;
  resident: ImportPersonInput | null;
  coefficient: string | null;
};

/**
 * One data record of an import file: its line in the file (the header is line 1) and its cell text.
 * `dateCells` lists the column indexes whose spreadsheet value was a date; those cells are refused.
 */
export type ImportRecord = { line: number; cells: string[]; dateCells?: readonly number[] };

/** `rows` exists only when the whole file is valid (RN-5, all or nothing). */
export type ParseResult =
  | { ok: true; rows: ParsedUnitRow[] }
  | { ok: false; kind: "format"; message: string }
  /** The .xlsx expands past a ceiling (inflated size, entries, or worksheet grid): refused before any spreadsheet parsing. */
  | { ok: false; kind: "limit" }
  | { ok: false; kind: "rows"; errors: RowError[] };

/**
 * RFC 4180 subset: quoted fields with doubled quotes, LF or CRLF line endings.
 * Returns records as cell arrays; record 1 is the header. Parsing stops once more than maxRecords records exist.
 */
export function parseCsv(text: string, maxRecords = Number.POSITIVE_INFINITY): string[][] | null {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  // Blank records are dropped; returns true once more than maxRecords records exist.
  const endRecord = (): boolean => {
    record.push(field);
    if (!(record.length === 1 && field.trim() === "")) records.push(record);
    record = [];
    field = "";
    return records.length > maxRecords;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += c;
      }
      continue;
    }
    if (c === '"' && field === "") quoted = true;
    else if (c === ",") {
      record.push(field);
      field = "";
    } else if (c === "\r") continue;
    else if (c === "\n") {
      if (endRecord()) return records;
    } else field += c;
  }
  if (quoted) return null;
  if (field !== "" || record.length > 0) endRecord();
  return records;
}

function fieldError(row: number, field: string, message: string): RowError {
  return { row, field, message };
}

/** CSV text in, validated rows out. */
export function parseUnitImport(text: string): ParseResult {
  const records = parseCsv(text, MAX_IMPORT_ROWS + 1);
  if (records === null) return { ok: false, kind: "format", message: "CSV con comilla sin cerrar" };
  const [header, ...dataRecords] = records;
  if (!header) return { ok: false, kind: "format", message: "El archivo está vacío" };
  return parseUnitRecords(
    header,
    dataRecords.map((cells, idx) => ({ line: idx + 2, cells })),
  );
}

/**
 * Validates the header (columns checked before anything is written) and every data record, then builds the rows.
 * Shared by the CSV and the xlsx readers, so both produce the same report.
 */
export function parseUnitRecords(header: readonly string[], dataRecords: readonly ImportRecord[]): ParseResult {
  const names = header.map((h) => h.trim().toLowerCase());
  for (const required of REQUIRED_HEADERS) {
    if (!names.includes(required)) {
      return { ok: false, kind: "format", message: `Falta la columna ${required}` };
    }
  }
  const allowed: readonly string[] = [...REQUIRED_HEADERS, ...OPTIONAL_HEADERS];
  const unknown = names.filter((n) => !allowed.includes(n));
  if (unknown.length > 0) {
    return { ok: false, kind: "format", message: `Columnas no reconocidas: ${unknown.join(", ")}` };
  }
  if (new Set(names).size !== names.length) {
    return { ok: false, kind: "format", message: "Columnas repetidas en el encabezado" };
  }
  if (dataRecords.length === 0) return { ok: false, kind: "format", message: "El archivo no tiene filas de datos" };
  if (dataRecords.length > MAX_IMPORT_ROWS) {
    return { ok: false, kind: "format", message: `Máximo ${MAX_IMPORT_ROWS} filas por archivo` };
  }

  const col = (name: string) => names.indexOf(name);
  const rows: ParsedUnitRow[] = [];
  const errors: RowError[] = [];
  const seenCodes = new Map<string, number>();

  dataRecords.forEach(({ line: row, cells, dateCells }) => {
    if (cells.length !== names.length) {
      errors.push(fieldError(row, "*", `Se esperaban ${names.length} columnas y llegaron ${cells.length}`));
      return;
    }
    // A date typed in Excel has no text form the parser can trust (e.g. "1/2" for a unit code): refuse the cell.
    const dateColumnErrors = (dateCells ?? []).map((index) =>
      fieldError(row, names[index] ?? "*", "Celda con fecha: escriba el valor como texto o número"),
    );
    errors.push(...dateColumnErrors);
    // PostgreSQL text cannot hold NUL, and a lone surrogate does not survive UTF-8: report the cell instead of failing the write.
    const unstorable = names.filter((_, index) => {
      const value = cells[index] ?? "";
      return value.includes("\u0000") || !value.isWellFormed();
    });
    errors.push(...unstorable.map((name) => fieldError(row, name, "La celda tiene caracteres no permitidos")));
    const get = (name: string) => (col(name) >= 0 ? (cells[col(name)] ?? "").trim() : "");

    const unitCode = get("unit_code");
    const unitType = get("unit_type");
    const floorRaw = get("floor");
    const areaRaw = get("area_m2");
    let rowOk = true;

    if (unitCode === "" || unitCode.length > MAX_TEXT) {
      errors.push(fieldError(row, "unit_code", "Código de unidad obligatorio (máximo 200 caracteres)"));
      rowOk = false;
    } else if (seenCodes.has(unitCode)) {
      errors.push(fieldError(row, "unit_code", `Código repetido en el archivo (fila ${seenCodes.get(unitCode)})`));
      rowOk = false;
    }
    if (unitType === "" || unitType.length > MAX_TEXT) {
      errors.push(fieldError(row, "unit_type", "Tipo de unidad obligatorio (máximo 200 caracteres)"));
      rowOk = false;
    } else if (!isUnitType(unitType)) {
      errors.push(fieldError(row, "unit_type", "Tipo de unidad debe ser apartamento, casa, local, parqueadero o deposito"));
      rowOk = false;
    }

    let floor: number | null = null;
    if (floorRaw !== "") {
      const n = Number(floorRaw);
      if (!/^-?\d+$/.test(floorRaw) || !Number.isInteger(n) || n < -10 || n > 200) {
        errors.push(fieldError(row, "floor", "Piso debe ser un entero entre -10 y 200"));
        rowOk = false;
      } else floor = n;
    }

    let areaM2: string | null = null;
    if (areaRaw !== "") {
      areaM2 = parseAreaM2(areaRaw);
      if (areaM2 === null) {
        errors.push(fieldError(row, "area_m2", `Área debe ser un número positivo menor a ${MAX_AREA_M2} con hasta 2 decimales (punto)`));
        rowOk = false;
      }
    }

    const coefficientRaw = get("coefficient");
    let coefficient: string | null = null;
    if (coefficientRaw !== "") {
      coefficient = parseCoefficient(coefficientRaw);
      if (coefficient === null) {
        errors.push(fieldError(row, "coefficient", "Coeficiente debe ser un decimal positivo hasta 100 con máximo 6 decimales (punto)"));
        rowOk = false;
      }
    }

    // Owner and resident share the same shape: an all-or-nothing group with document type, document and name.
    const parsePerson = (prefix: "owner" | "resident"): ImportPersonInput | null => {
      const documentTypeRaw = get(`${prefix}_document_type`);
      const document = get(`${prefix}_document`);
      const fullName = get(`${prefix}_name`);
      const email = get(`${prefix}_email`);
      const phone = get(`${prefix}_phone`);
      const any = [documentTypeRaw, document, fullName, email, phone].some((v) => v !== "");
      if (!any) return null;

      const documentType = documentTypeRaw.toUpperCase();
      let personOk = true;
      if (!(IMPORT_DOCUMENT_TYPES as readonly string[]).includes(documentType)) {
        errors.push(fieldError(row, `${prefix}_document_type`, `Tipo de documento debe ser ${IMPORT_DOCUMENT_TYPES.join(", ")}`));
        personOk = false;
      }
      if (document === "" || document.length > MAX_DOCUMENT) {
        errors.push(fieldError(row, `${prefix}_document`, "Documento obligatorio (máximo 40 caracteres)"));
        personOk = false;
      }
      if (fullName === "" || fullName.length > MAX_PERSON_NAME) {
        errors.push(fieldError(row, `${prefix}_name`, "Nombre obligatorio (máximo 200 caracteres)"));
        personOk = false;
      }
      if (email !== "" && (email.length > MAX_EMAIL || !email.includes("@"))) {
        errors.push(fieldError(row, `${prefix}_email`, "Correo no válido"));
        personOk = false;
      }
      if (phone !== "" && phone.length > MAX_PHONE) {
        errors.push(fieldError(row, `${prefix}_phone`, "Teléfono demasiado largo (máximo 40 caracteres)"));
        personOk = false;
      }
      if (!personOk) {
        rowOk = false;
        return null;
      }
      return { documentType, documentNumber: document, fullName, email: email || null, phone: phone || null };
    };
    const owner = parsePerson("owner");
    const resident = parsePerson("resident");

    if (rowOk) {
      seenCodes.set(unitCode, row);
      rows.push({ row, unitCode, unitType, floor, areaM2, owner, resident, coefficient });
    }
  });

  // A file carries coefficients for every unit or for none.
  const withCoefficient = rows.filter((r) => r.coefficient !== null).length;
  if (withCoefficient > 0) {
    for (const r of rows) {
      if (r.coefficient === null) {
        errors.push(fieldError(r.row, "coefficient", "Falta el coeficiente: si una fila lo trae, todas deben traerlo"));
      }
    }
  }
  // RN-5, all or nothing: one rejected line refuses the whole file, so no row is written.
  if (errors.length > 0) return { ok: false, kind: "rows", errors: errors.sort((a, b) => a.row - b.row) };
  return { ok: true, rows };
}
