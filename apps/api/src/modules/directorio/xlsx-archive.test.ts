// Zip bomb guard (xlsx-archive.ts). Fixtures are built in memory with fflate, then patched where a test needs a header
// that lies. Nothing here touches the database.
import { describe, expect, test } from "bun:test";
import { strToU8, zipSync } from "fflate";
import { checkXlsxArchive, MAX_XLSX_ENTRIES, MAX_XLSX_UNCOMPRESSED_BYTES } from "./xlsx-archive.ts";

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

  test("entries whose declared sizes add up past the ceiling are refused before any inflation", () => {
    const four = new Uint8Array(4 * MiB);
    const bytes = zipSync({ "a.bin": four, "b.bin": four, "c.bin": four }, { level: 9 });
    expect(checkXlsxArchive(bytes)).toEqual({ ok: false, reason: "limit" });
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
