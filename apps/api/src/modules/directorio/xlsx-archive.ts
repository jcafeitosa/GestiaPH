// Zip bomb guard for .xlsx uploads (spec M1 US-2). read-excel-file inflates every entry of the archive with no ceiling,
// and the 1 MiB upload limit counts compressed bytes only, so a small upload can expand to close to 1 GiB. This module
// reads the zip central directory itself, cross-checks each entry against its local header, and inflates every entry
// under one shared byte budget before the spreadsheet reader sees the file. Declared sizes are not trusted: the inflated
// length and CRC of each entry must match them. It also bounds the grid each worksheet asks for (see checkSheetGrid): the
// reader fills every gap up to the last row and column an address names, so a 2 KB file can ask for 100 million rows.
import { crc32, inflateRawSync } from "node:zlib";

/**
 * Ceiling on the total uncompressed size of all entries of an .xlsx.
 *
 * Why 10 MiB (R1): a 10 MiB sheet holds about 144 thousand inline-string cells. In the review that measured it, reading
 * such a sheet took 1.2 s and 252 MB of RSS. Those figures come from the review brief and were not re-measured in this
 * change. The only size the M1 spec states is the upload itself; no spec defines an inflated ceiling, so the value is a
 * technical choice: a confirmar pelo CTO. The compressed upload limit (1 MiB, handlers.ts MAX_IMPORT_BYTES) is separate.
 */
export const MAX_XLSX_UNCOMPRESSED_BYTES = 10 * 1024 * 1024;
/** Ceiling on the number of entries (files) in an .xlsx archive. */
export const MAX_XLSX_ENTRIES = 1000;

/**
 * Ceilings on the last row and the last column a worksheet may address. The import takes 5000 rows of at most 15 columns;
 * the rest is slack for blank rows and stray cells. Both also cap the `<row>` count and the `<c>` count of one row, because
 * elements without an `r` attribute take the next position.
 */
export const MAX_XLSX_SHEET_ROWS = 10_000;
export const MAX_XLSX_SHEET_COLUMNS = 256;

/** "limit": the archive is over a ceiling. "format": the bytes are not a well-formed, self-consistent zip. */
export type ArchiveCheck = { ok: true } | { ok: false; reason: "limit" | "format" };

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const EOCD_SIZE = 22;
const MAX_COMMENT_SIZE = 0xffff;
/** The value zip64 writes in a 32-bit field whose real value is in a zip64 extra record, which this module refuses. */
const ZIP64_MARKER = 0xffffffff;
const CENTRAL_FIXED_SIZE = 46;
const LOCAL_FIXED_SIZE = 30;
const STORED = 0;
const DEFLATED = 8;
const FLAG_ENCRYPTED = 0x0001;
const FLAG_DATA_DESCRIPTOR = 0x0008;
const OVER_LIMIT: ArchiveCheck = { ok: false, reason: "limit" };

class MalformedArchive extends Error {}

/** Inflates one raw deflate entry, and refuses output longer than `maxOutputLength`. Injectable so tests can see the cap. */
export type RawInflater = (data: Uint8Array, options: { maxOutputLength: number }) => Uint8Array;

/** Checks an .xlsx before any spreadsheet parsing. Never throws on hostile input: every failure is a returned value. */
export function checkXlsxArchive(bytes: Uint8Array, inflate: RawInflater = inflateRawSync): ArchiveCheck {
  try {
    return inspectArchive(bytes, inflate);
  } catch (err) {
    if (err instanceof MalformedArchive) return { ok: false, reason: "format" };
    throw err;
  }
}

function inspectArchive(bytes: Uint8Array, inflate: RawInflater): ArchiveCheck {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const at = (offset: number, size: number): number => {
    if (!Number.isInteger(offset) || offset < 0 || offset + size > bytes.byteLength) throw new MalformedArchive();
    return offset;
  };
  const u16 = (offset: number): number => view.getUint16(at(offset, 2), true);
  const u32 = (offset: number): number => view.getUint32(at(offset, 4), true);

  const eocd = findEndOfCentralDirectory(view, bytes.byteLength);
  if (eocd < 0) throw new MalformedArchive();
  const diskNumber = u16(eocd + 4);
  const centralDisk = u16(eocd + 6);
  const entriesOnDisk = u16(eocd + 8);
  const entryCount = u16(eocd + 10);
  const centralSize = u32(eocd + 12);
  const centralOffset = u32(eocd + 16);
  if (diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount) throw new MalformedArchive();
  // Zip64 records are refused: a unit list does not need them, and their sentinels would hide the real sizes.
  if (entryCount === 0xffff || centralSize === ZIP64_MARKER || centralOffset === ZIP64_MARKER) {
    throw new MalformedArchive();
  }
  if (entryCount > MAX_XLSX_ENTRIES) return OVER_LIMIT;
  if (centralOffset + centralSize !== eocd) throw new MalformedArchive();

  let cursor = centralOffset;
  let declaredTotal = 0;
  let inflatedTotal = 0;
  const names = new Set<string>();
  for (let i = 0; i < entryCount; i++) {
    const central = cursor;
    if (u32(central) !== CENTRAL_SIGNATURE) throw new MalformedArchive();
    const flags = u16(central + 8);
    const method = u16(central + 10);
    const crc = u32(central + 16);
    const compressedSize = u32(central + 20);
    const size = u32(central + 24);
    const nameLength = u16(central + 28);
    const extraLength = u16(central + 30);
    const commentLength = u16(central + 32);
    const localOffset = u32(central + 42);
    const nameAt = central + CENTRAL_FIXED_SIZE;
    cursor = nameAt + nameLength + extraLength + commentLength;
    if (cursor > eocd) throw new MalformedArchive();
    if ((flags & FLAG_ENCRYPTED) !== 0 || (method !== STORED && method !== DEFLATED)) throw new MalformedArchive();
    // A 0xffffffff in an entry's own fields is the zip64 marker. Refuse it before any of these values is summed.
    if (compressedSize === ZIP64_MARKER || size === ZIP64_MARKER || localOffset === ZIP64_MARKER) {
      throw new MalformedArchive();
    }
    // Two entries with one name would let the reader pick either; the name is compared byte for byte.
    let name = "";
    for (let k = 0; k < nameLength; k++) name += String.fromCharCode(view.getUint8(at(nameAt + k, 1)));
    if (names.has(name)) throw new MalformedArchive();
    names.add(name);
    declaredTotal += size;
    if (declaredTotal > MAX_XLSX_UNCOMPRESSED_BYTES) return OVER_LIMIT;

    // The reader finds each entry's data through the local header, so the local header must agree with the central one.
    const local = localOffset;
    if (local + LOCAL_FIXED_SIZE > centralOffset || u32(local) !== LOCAL_SIGNATURE) throw new MalformedArchive();
    const localFlags = u16(local + 6);
    const localMethod = u16(local + 8);
    const localCrc = u32(local + 14);
    const localCompressed = u32(local + 18);
    const localSize = u32(local + 22);
    const localNameLength = u16(local + 26);
    const localExtraLength = u16(local + 28);
    if ((localFlags & FLAG_ENCRYPTED) !== 0 || localMethod !== method || localNameLength !== nameLength) {
      throw new MalformedArchive();
    }
    for (let k = 0; k < nameLength; k++) {
      if (view.getUint8(at(local + LOCAL_FIXED_SIZE + k, 1)) !== view.getUint8(at(nameAt + k, 1))) {
        throw new MalformedArchive();
      }
    }
    // A data descriptor (flag 0x08 in the local header) leaves the local size and CRC fields zero, and the real values
    // follow the data. Then only the central values and the inflated bytes count, and both are checked below. Without
    // the flag the local fields must repeat the central ones exactly.
    if ((localFlags & FLAG_DATA_DESCRIPTOR) === 0 && (localCrc !== crc || localCompressed !== compressedSize || localSize !== size)) {
      throw new MalformedArchive();
    }
    const dataStart = local + LOCAL_FIXED_SIZE + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > centralOffset) throw new MalformedArchive();

    const data = bytes.subarray(dataStart, dataEnd);
    const budget = MAX_XLSX_UNCOMPRESSED_BYTES - inflatedTotal;
    let inflated: Uint8Array;
    if (method === STORED) {
      if (compressedSize !== size) throw new MalformedArchive();
      if (data.byteLength > budget) return OVER_LIMIT;
      inflated = data;
    } else {
      try {
        // One byte more than the budget: the cap fires only when the entry really exceeds what is left.
        inflated = inflate(data, { maxOutputLength: budget + 1 });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE") return OVER_LIMIT;
        throw new MalformedArchive();
      }
    }
    inflatedTotal += inflated.byteLength;
    if (inflatedTotal > MAX_XLSX_UNCOMPRESSED_BYTES) return OVER_LIMIT;
    if (inflated.byteLength !== size || crc32(inflated) >>> 0 !== crc) throw new MalformedArchive();
    if (!checkSheetGrid(inflated)) return OVER_LIMIT;
  }
  if (cursor !== eocd) throw new MalformedArchive();
  return { ok: true };
}

/** A `<row>` or `<c>` start tag, with or without a namespace prefix. */
const GRID_ELEMENT = /<(?:[^\s<>/:]*:)*(row|c)(?=[\s/>])/g;
/** Any attribute whose local name is `r`, in either quote style: in a worksheet it always holds a row or cell address. */
const GRID_ADDRESS = /(?<![\w.-])r\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
/** The only address forms accepted: "12" or "AB12". Exponents, hex and character references are refused, not decoded. */
const PLAIN_ADDRESS = /^([A-Z]{0,3})([0-9]{1,7})$/;

/**
 * True when an entry asks the reader for a grid within the ceilings. Only entries that mention `sheetData` hold a grid;
 * the reader ignores `<row>` and `<c>` outside that element. This is a text scan and not an XML parse, so it errs on the
 * side of refusal: an address in any form other than the plain one makes the file malformed.
 */
function checkSheetGrid(entry: Uint8Array): boolean {
  const bytes = Buffer.from(entry.buffer, entry.byteOffset, entry.byteLength);
  if (!bytes.includes("sheetData")) return true;
  const xml = bytes.toString("latin1");
  let rows = 0;
  let cellsInRow = 0;
  for (const [, element] of xml.matchAll(GRID_ELEMENT)) {
    if (element === "row") {
      rows += 1;
      cellsInRow = 0;
    } else cellsInRow += 1;
    if (rows > MAX_XLSX_SHEET_ROWS || cellsInRow > MAX_XLSX_SHEET_COLUMNS) return false;
  }
  for (const [, doubleQuoted, singleQuoted] of xml.matchAll(GRID_ADDRESS)) {
    const address = PLAIN_ADDRESS.exec(doubleQuoted ?? singleQuoted ?? "");
    if (!address) throw new MalformedArchive();
    const [, letters = "", digits = ""] = address;
    let column = 0;
    for (const letter of letters) column = column * 26 + letter.charCodeAt(0) - 64;
    if (Number(digits) > MAX_XLSX_SHEET_ROWS || column > MAX_XLSX_SHEET_COLUMNS) return false;
  }
  return true;
}

/**
 * Offset of the end-of-central-directory record. It must end the file: an archive comment is accepted, but only when its
 * declared length reaches exactly the end of the file.
 */
function findEndOfCentralDirectory(view: DataView, length: number): number {
  const last = length - EOCD_SIZE;
  const lowest = Math.max(0, last - MAX_COMMENT_SIZE);
  for (let offset = last; offset >= lowest; offset--) {
    if (view.getUint32(offset, true) === EOCD_SIGNATURE) {
      const commentLength = view.getUint16(offset + 20, true);
      return offset + EOCD_SIZE + commentLength === length ? offset : -1;
    }
  }
  return -1;
}
