// CSV import for unit inventory (spec M1 RN-5). Pure: no I/O, so every rule is testable without a database.
import type { CreateUnitInput } from "./service.ts";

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
const OPTIONAL_HEADERS = ["floor", "area_m2"] as const;

export type RowError = { row: number; field: string; message: string };

export type ParsedUnitRow = CreateUnitInput & { row: number };

export type ParseResult =
  | { ok: true; rows: ParsedUnitRow[] }
  | { ok: false; kind: "format"; message: string }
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

export function parseUnitImport(text: string): ParseResult {
  const records = parseCsv(text, MAX_IMPORT_ROWS + 1);
  if (records === null) return { ok: false, kind: "format", message: "CSV con comilla sin cerrar" };
  const [header, ...dataRecords] = records;
  if (!header) return { ok: false, kind: "format", message: "El archivo está vacío" };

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

  dataRecords.forEach((cells, idx) => {
    const row = idx + 2; // header is record 1
    if (cells.length !== names.length) {
      errors.push(fieldError(row, "*", `Se esperaban ${names.length} columnas y llegaron ${cells.length}`));
      return;
    }
    const get = (name: string) => (cells[col(name)] ?? "").trim();

    const unitCode = get("unit_code");
    const unitType = get("unit_type");
    const floorRaw = col("floor") >= 0 ? get("floor") : "";
    const areaRaw = col("area_m2") >= 0 ? get("area_m2") : "";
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
      errors.push(fieldError(row, "unit_type", "Tipo de unidad debe ser apartamento, local, parqueadero o deposito"));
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

    if (rowOk) {
      seenCodes.set(unitCode, row);
      rows.push({ row, unitCode, unitType, floor, areaM2 });
    }
  });

  if (errors.length > 0) return { ok: false, kind: "rows", errors };
  return { ok: true, rows };
}
