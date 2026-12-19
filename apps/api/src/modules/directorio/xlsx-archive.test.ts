// Zip bomb guard (xlsx-archive.ts). Fixtures are built in memory with fflate, then patched where a test needs a header
// that lies. Nothing here touches the database.
import { describe, expect, test } from "bun:test";
import { constants, deflateRawSync, inflateRawSync } from "node:zlib";
import { strToU8, zipSync } from "fflate";
import { workbookAtSize, workbookZip } from "../../../test/xlsx-worst-case.ts";
import {
  checkXlsxArchive,
  MAX_XLSX_ENTRIES,
  MAX_XLSX_SHEET_COLUMNS,
  MAX_XLSX_SHEET_ROWS,
  MAX_XLSX_UNCOMPRESSED_BYTES,
  type RawInflater,
} from "./xlsx-archive.ts";

const MiB = 1024 * 1024;
const SHEET = "xl/worksheets/sheet1.xml";

/** A deflated entry of `size` zero bytes: a few kilobytes on disk, `size` bytes once inflated. */
const zeros = (size: number) => zipSync({ [SHEET]: new Uint8Array(size) }, { level: 9 });

/** Byte offset of the first central directory record. Fixtures built here hold one entry, so the local header is at 0. */
function centralAt(bytes: Uint8Array): number {
  for (let i = 0; i + 4 <= bytes.length; i++) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x01 && bytes[i + 3] === 0x02) return i;
  }
  throw new Error("no central directory record");
}

function view(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Rewrites the declared uncompressed size of the single entry in both its central and its local header. */
function declareSize(bytes: Uint8Array, size: number): Uint8Array {
  const out = bytes.slice();
  const dv = view(out);
  dv.setUint32(centralAt(out) + 24, size, true);
  dv.setUint32(22, size, true);
  return out;
}

describe("checkXlsxArchive: zip bomb ceiling", () => {
  test("an entry that inflates past the ceiling is refused, even though it is tiny on disk", () => {
    const bomb = zeros(MAX_XLSX_UNCOMPRESSED_BYTES + MiB);
    expect(bomb.byteLength).toBeLessThan(MiB);
    expect(checkXlsxArchive(bomb)).toEqual({ ok: false, reason: "limit" });
  });

  test("a central directory that declares a small size is still refused: the inflated bytes are what count", () => {
    const lying = declareSize(zeros(MAX_XLSX_UNCOMPRESSED_BYTES + MiB), 1000);
    expect(checkXlsxArchive(lying)).toEqual({ ok: false, reason: "limit" });
  });

  test("entries whose declared sizes add up past the ceiling are refused before the entry that crosses it is inflated", () => {
    const half = new Uint8Array(Math.floor(MAX_XLSX_UNCOMPRESSED_BYTES / 2) + 1);
    const bytes = zipSync({ "a.bin": half, "b.bin": half, "c.bin": half }, { level: 9 });
    expect(checkXlsxArchive(bytes)).toEqual({ ok: false, reason: "limit" });
  });

  test("an archive whose entries total exactly the ceiling is accepted, and one byte more is refused", () => {
    // 1000 worst-case rows inflate to about 7.4 MiB; whitespace pads the rest.
    expect(checkXlsxArchive(workbookAtSize(MAX_XLSX_UNCOMPRESSED_BYTES, 1000))).toEqual({ ok: true });
    expect(checkXlsxArchive(workbookAtSize(MAX_XLSX_UNCOMPRESSED_BYTES + 1, 1000))).toEqual({ ok: false, reason: "limit" });
  });

  test("a stored (uncompressed) entry over the ceiling is refused", () => {
    const bytes = zipSync({ [SHEET]: new Uint8Array(MAX_XLSX_UNCOMPRESSED_BYTES + 1) }, { level: 0 });
    expect(checkXlsxArchive(bytes)).toEqual({ ok: false, reason: "limit" });
  });

  test("an archive with more entries than the ceiling is refused", () => {
    const files: Record<string, Uint8Array> = {};
    for (let i = 0; i <= MAX_XLSX_ENTRIES; i++) files[`f${i}.txt`] = strToU8(String(i % 10));
    expect(checkXlsxArchive(zipSync(files))).toEqual({ ok: false, reason: "limit" });
  });
});

describe("checkXlsxArchive: declared and actual data must agree", () => {
  test("a declared size that the inflated bytes do not match is a format error", () => {
    const bytes = declareSize(zipSync({ [SHEET]: strToU8("x".repeat(500)) }), 1000);
    expect(checkXlsxArchive(bytes)).toEqual({ ok: false, reason: "format" });
  });

  test("a local header whose CRC disagrees with the central directory is a format error", () => {
    const bytes = zipSync({ [SHEET]: strToU8("unit_code,unit_type\n101,casa\n") });
    const tampered = bytes.slice();
    view(tampered).setUint32(14, 0xdeadbeef, true);
    expect(checkXlsxArchive(tampered)).toEqual({ ok: false, reason: "format" });
  });

  test("an encrypted entry is a format error", () => {
    const bytes = zipSync({ [SHEET]: strToU8("unit_code,unit_type\n101,casa\n") });
    const tampered = bytes.slice();
    const dv = view(tampered);
    dv.setUint16(centralAt(tampered) + 8, dv.getUint16(centralAt(tampered) + 8, true) | 1, true);
    dv.setUint16(6, dv.getUint16(6, true) | 1, true);
    expect(checkXlsxArchive(tampered)).toEqual({ ok: false, reason: "format" });
  });

  test("bytes that are not a zip, and a zip cut before its directory, are format errors", () => {
    expect(checkXlsxArchive(strToU8("unit_code,unit_type\n101,casa\n"))).toEqual({ ok: false, reason: "format" });
    const whole = zipSync({ [SHEET]: strToU8("x") });
    expect(checkXlsxArchive(whole.subarray(0, whole.length - 30))).toEqual({ ok: false, reason: "format" });
  });
});

describe("checkXlsxArchive: archives within the ceiling", () => {
  test("a workbook-sized archive within the ceiling passes", () => {
    const row = "<row><c t=\"inlineStr\"><is><t>101</t></is></c></row>";
    const bytes = zipSync({ [SHEET]: strToU8(row.repeat(50_000)), "xl/styles.xml": strToU8("<styleSheet/>") });
    expect(checkXlsxArchive(bytes)).toEqual({ ok: true });
  });

  test("a streamed archive (data descriptor: local sizes zero) passes when the central values are right", () => {
    const text = strToU8("unit_code,unit_type\n101,casa\n");
    const streamed = zipSync({ [SHEET]: text }).slice();
    const dv = view(streamed);
    const central = centralAt(streamed);
    const crc = dv.getUint32(central + 16, true);
    dv.setUint16(6, dv.getUint16(6, true) | 0x0008, true);
    dv.setUint32(14, 0, true);
    dv.setUint32(18, 0, true);
    dv.setUint32(22, 0, true);
    expect(dv.getUint32(central + 16, true)).toBe(crc);
    expect(checkXlsxArchive(streamed)).toEqual({ ok: true });
  });
});

/** Offsets of every central directory record, walked from the end-of-central-directory record. */
function centralRecords(bytes: Uint8Array): number[] {
  const dv = view(bytes);
  const eocd = bytes.byteLength - 22;
  const count = dv.getUint16(eocd + 10, true);
  const out: number[] = [];
  let at = dv.getUint32(eocd + 16, true);
  for (let i = 0; i < count; i++) {
    out.push(at);
    at += 46 + dv.getUint16(at + 28, true) + dv.getUint16(at + 30, true) + dv.getUint16(at + 32, true);
  }
  return out;
}

/** Rewrites every occurrence of `from` as `to` (same length), in the local and the central headers alike. */
function renameEverywhere(bytes: Uint8Array, from: string, to: string): Uint8Array {
  const out = bytes.slice();
  const a = strToU8(from);
  const b = strToU8(to);
  for (let i = 0; i + a.length <= out.length; i++) {
    if (a.every((byte, k) => out[i + k] === byte)) out.set(b, i);
  }
  return out;
}

describe("checkXlsxArchive: the inflate call is capped by the shared budget", () => {
  test("each inflate call gets the bytes left in the budget, plus one", () => {
    const caps: (number | undefined)[] = [];
    const recording: RawInflater = (data, options) => {
      caps.push(options.maxOutputLength);
      return inflateRawSync(data, options);
    };
    const bytes = zipSync({ "xl/a.xml": new Uint8Array(4 * MiB), "xl/b.xml": new Uint8Array(4 * MiB) }, { level: 9 });
    expect(checkXlsxArchive(bytes, recording)).toEqual({ ok: true });
    expect(caps).toEqual([MAX_XLSX_UNCOMPRESSED_BYTES + 1, MAX_XLSX_UNCOMPRESSED_BYTES - 4 * MiB + 1]);
  });
});

describe("checkXlsxArchive: zip64 markers and compression methods", () => {
  test("a zip64 end-of-central-directory marker (0xffff entries) is a format error, not a limit", () => {
    const tampered = zipSync({ [SHEET]: strToU8("unit_code,unit_type\n101,casa\n") }).slice();
    const dv = view(tampered);
    const eocd = tampered.byteLength - 22;
    dv.setUint16(eocd + 8, 0xffff, true);
    dv.setUint16(eocd + 10, 0xffff, true);
    expect(checkXlsxArchive(tampered)).toEqual({ ok: false, reason: "format" });
  });

  test("an entry with method 12 (bzip2) is a format error, even when its bytes are valid deflate", () => {
    const tampered = zipSync({ [SHEET]: strToU8("unit_code,unit_type\n101,casa\n".repeat(40)) }, { level: 9 }).slice();
    const dv = view(tampered);
    expect(dv.getUint16(centralAt(tampered) + 10, true)).toBe(8);
    dv.setUint16(8, 12, true);
    dv.setUint16(centralAt(tampered) + 10, 12, true);
    expect(checkXlsxArchive(tampered)).toEqual({ ok: false, reason: "format" });
  });
});

describe("checkXlsxArchive: entry names are unique in the central directory", () => {
  const twoEntries = () => zipSync({ "xl/a1.xml": strToU8("<a/>"), "xl/b1.xml": strToU8("<b/>") });

  test("two entries with different names of the same length are accepted (control for the next test)", () => {
    expect(checkXlsxArchive(twoEntries())).toEqual({ ok: true });
  });

  test("a second entry that repeats the first entry's name is a format error", () => {
    const tampered = renameEverywhere(twoEntries(), "xl/b1.xml", "xl/a1.xml");
    expect(centralRecords(tampered)).toHaveLength(2);
    expect(checkXlsxArchive(tampered)).toEqual({ ok: false, reason: "format" });
  });
});

describe("checkXlsxArchive: a zip64 marker in an entry's own fields is a format error", () => {
  // 0xffffffff in a per-entry size or offset is the zip64 marker: the real value lives in an extra record this module
  // refuses. It must not be summed as a size, or the archive would read as "limit" instead of "format".
  const ZIP64_MARKER = 0xffffffff;
  const entryAt = (bytes: Uint8Array, field: number, value: number) => {
    const out = bytes.slice();
    view(out).setUint32(centralAt(out) + field, value, true);
    return out;
  };

  test("an uncompressed size of 0xffffffff is a format error, not a limit", () => {
    const bytes = entryAt(zipSync({ [SHEET]: strToU8("unit_code,unit_type\n101,casa\n") }), 24, ZIP64_MARKER);
    expect(checkXlsxArchive(bytes)).toEqual({ ok: false, reason: "format" });
  });

  test("a compressed size of 0xffffffff is a format error", () => {
    const bytes = entryAt(zipSync({ [SHEET]: strToU8("unit_code,unit_type\n101,casa\n") }), 20, ZIP64_MARKER);
    expect(checkXlsxArchive(bytes)).toEqual({ ok: false, reason: "format" });
  });

  test("a local header offset of 0xffffffff is a format error", () => {
    const bytes = entryAt(zipSync({ [SHEET]: strToU8("unit_code,unit_type\n101,casa\n") }), 42, ZIP64_MARKER);
    expect(checkXlsxArchive(bytes)).toEqual({ ok: false, reason: "format" });
  });
});

describe("checkXlsxArchive: the end-of-central-directory record must end the file", () => {
  /** Appends `tail` after a zip, and sets the EOCD's comment length to `commentLength`. */
  function withTail(bytes: Uint8Array, tail: string, commentLength: number): Uint8Array {
    const body = bytes.slice();
    const eocd = body.byteLength - 22;
    view(body).setUint16(eocd + 20, commentLength, true);
    const out = new Uint8Array(body.byteLength + tail.length);
    out.set(body);
    out.set(strToU8(tail), body.byteLength);
    return out;
  }

  test("an archive comment whose declared length reaches the end of the file is accepted", () => {
    const bytes = withTail(zipSync({ [SHEET]: strToU8("unit_code,unit_type\n101,casa\n") }), "exported by a tool", 18);
    expect(checkXlsxArchive(bytes)).toEqual({ ok: true });
  });

  test("bytes after the end-of-central-directory record that its comment length does not cover are a format error", () => {
    const bytes = withTail(zipSync({ [SHEET]: strToU8("unit_code,unit_type\n101,casa\n") }), "junk", 0);
    expect(checkXlsxArchive(bytes)).toEqual({ ok: false, reason: "format" });
  });
});

describe("checkXlsxArchive: the production inflater is capped", () => {
  /**
   * One deflated entry whose headers declare `declaredSize` bytes, whatever its stream holds. Built by hand so the test
   * can put arbitrary bytes after a deflate prefix.
   */
  function rawZip(name: string, stream: Uint8Array, declaredSize: number): Uint8Array {
    const nameBytes = strToU8(name);
    const local = 30 + nameBytes.length;
    const central = 46 + nameBytes.length;
    const out = new Uint8Array(local + stream.length + central + 22);
    const dv = view(out);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(8, 8, true);
    dv.setUint32(18, stream.length, true);
    dv.setUint32(22, declaredSize, true);
    dv.setUint16(26, nameBytes.length, true);
    out.set(nameBytes, 30);
    out.set(stream, local);
    const cd = local + stream.length;
    dv.setUint32(cd, 0x02014b50, true);
    dv.setUint16(cd + 4, 20, true);
    dv.setUint16(cd + 6, 20, true);
    dv.setUint16(cd + 10, 8, true);
    dv.setUint32(cd + 20, stream.length, true);
    dv.setUint32(cd + 24, declaredSize, true);
    dv.setUint16(cd + 28, nameBytes.length, true);
    dv.setUint32(cd + 42, 0, true);
    out.set(nameBytes, cd + 46);
    const eocd = cd + central;
    dv.setUint32(eocd, 0x06054b50, true);
    dv.setUint16(eocd + 8, 1, true);
    dv.setUint16(eocd + 10, 1, true);
    dv.setUint32(eocd + 12, central, true);
    dv.setUint32(eocd + 16, cd, true);
    return out;
  }

  test("a stream that inflates past the budget is refused as limit, with no inflater passed in", () => {
    // 64 MiB of zeros deflated with a sync flush (no final block), then a reserved block type. Capped, the inflater
    // stops at the budget and the archive is a limit. Uncapped, the inflater reads on to the bad block and the archive
    // is a format error: so this result depends on the cap, and the headers declare 100 bytes, which is a lie.
    const head = deflateRawSync(new Uint8Array(64 * MiB), { finishFlush: constants.Z_SYNC_FLUSH, level: 9 });
    const stream = new Uint8Array(head.length + 1);
    stream.set(head);
    stream[head.length] = 0x07;
    expect(checkXlsxArchive(rawZip(SHEET, stream, 100))).toEqual({ ok: false, reason: "limit" });
  });
});

describe("checkXlsxArchive: worksheet grid", () => {
  const limit = { ok: false, reason: "limit" } as const;
  const format = { ok: false, reason: "format" } as const;
  const cellAt = (address: string) => `<row r="1"><c r="${address}"><v>1</v></c></row>`;

  test("the last row and column inside the ceilings pass, and one past either is refused", () => {
    expect(checkXlsxArchive(workbookZip(`<row r="${MAX_XLSX_SHEET_ROWS}"/>`))).toEqual({ ok: true });
    expect(checkXlsxArchive(workbookZip(`<row r="${MAX_XLSX_SHEET_ROWS + 1}"/>`))).toEqual(limit);
    expect(checkXlsxArchive(workbookZip(cellAt("IV1")))).toEqual({ ok: true });
    expect(checkXlsxArchive(workbookZip(cellAt("IW1")))).toEqual(limit);
    expect(checkXlsxArchive(workbookZip(cellAt(`A${MAX_XLSX_SHEET_ROWS + 1}`)))).toEqual(limit);
  });

  // Every form below reaches the same reader code as r="99999999", so a scan that misses one is bypassed.
  test.each([
    ["single quotes", `<row r='9999999'/>`, limit],
    ["spaces around =", `<row r = "9999999"/>`, limit],
    ["a newline before the name", `<row\nr="9999999"/>`, limit],
    ["a namespace prefix", `<x:row x:r="9999999"/>`, limit],
    ["no space after the previous attribute", `<row s="1"r="9999999"/>`, limit],
    ["eight digits", `<row r="99999999"/>`, format],
    ["an exponent", `<row r="1e8"/>`, format],
    ["hexadecimal", `<row r="0x5F5E0FF"/>`, format],
    ["a character reference", `<row r="&#57;999999"/>`, format],
    ["a decoy quote in another attribute", `<row a=" r='" r="9999999" z="'"/>`, format],
  ])("a far address written with %s is refused", (_form, sheetData, refusal) => {
    expect(checkXlsxArchive(workbookZip(sheetData))).toEqual(refusal);
  });

  test("rows and cells with no address count towards the same ceilings", () => {
    expect(checkXlsxArchive(workbookZip("<row/>".repeat(MAX_XLSX_SHEET_ROWS)))).toEqual({ ok: true });
    expect(checkXlsxArchive(workbookZip("<row/>".repeat(MAX_XLSX_SHEET_ROWS + 1)))).toEqual(limit);
    expect(checkXlsxArchive(workbookZip(`<row>${"<c/>".repeat(MAX_XLSX_SHEET_COLUMNS)}</row>`.repeat(2)))).toEqual({ ok: true });
    expect(checkXlsxArchive(workbookZip(`<row>${"<c/>".repeat(MAX_XLSX_SHEET_COLUMNS + 1)}</row>`))).toEqual(limit);
  });
});
