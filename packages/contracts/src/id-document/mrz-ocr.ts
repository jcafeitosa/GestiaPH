// Cleaning of raw OCR text from the MRZ of the digital cédula (ICAO Doc 9303 TD1). Pure: no I/O, no clock, no logging.
// The OCR engine is outside this module. This file only turns its text into candidate TD1 triples; the caller
// (index.ts, parseMrzOcrText) validates each candidate with parseIdDocument, which applies every ICAO check digit.
//
// Policy, in order:
//   1. Normalize: upper case, '«' and '‹' become '<', all whitespace inside a line is removed.
//   2. Shape: three lines (a fourth or later line is noise and dropped; the MRZ is the bottom block), or one 90-char
//      string split every 30 characters.
//   3. Length: a line of 30 is used as is. A line of 29 has one '<' filler missing; every insertion point is tried
//      and only interpretations that pass all check digits are kept. At most one short line is accepted.
//   4. Numeric fields only (TD1 field map): O->0, I->1, S->5, B->8. Letter fields are never corrected.
// A name line has no check digit, so a dropped '<' there can produce several valid readings. Those are rejected as
// ambiguous, not guessed.

import { TD1, TD1_LINE_LENGTH } from "./layouts.ts";

/** OCR confusions applied to numeric fields only. A numeric field cannot hold a letter, so each mapping is forced. */
export const OCR_DIGIT_CONFUSIONS: Readonly<Record<string, string>> = { O: "0", I: "1", S: "5", B: "8" };

type Range = { readonly start: number; readonly end: number };

/** Numeric positions of a TD1 triple: [line index, range]. Document number is digits-only for Colombian cédulas. */
const NUMERIC_FIELDS: ReadonlyArray<readonly [0 | 1, Range]> = [
  [0, TD1.upper.documentNumber],
  [0, TD1.upper.documentNumberCheck],
  [1, TD1.middle.birthDate],
  [1, TD1.middle.birthDateCheck],
  [1, TD1.middle.expiryDate],
  [1, TD1.middle.expiryDateCheck],
  [1, TD1.middle.compositeCheck],
];

const MAX_SHORT_LINES = 1;

/** Upper case, '<' for the look-alike characters OCR returns for filler, and no whitespace. Empty lines are dropped. */
export function normalizeOcrText(raw: string): string[] {
  return raw
    .replace(/\r\n?/g, "\n")
    .toUpperCase()
    .replace(/[«‹]/g, "<")
    .split("\n")
    .map((line) => line.replace(/\s+/g, ""))
    .filter((line) => line !== "");
}

/** Forces the numeric fields of one 30-character TD1 line. Other positions are returned unchanged. */
export function correctNumericFields(line: string, lineIndex: 0 | 1 | 2): string {
  const chars = line.split("");
  for (const [index, range] of NUMERIC_FIELDS) {
    if (index !== lineIndex) continue;
    for (let i = range.start; i < range.end && i < chars.length; i++) {
      const ch = chars[i] as string;
      chars[i] = OCR_DIGIT_CONFUSIONS[ch] ?? ch;
    }
  }
  return chars.join("");
}

/** Three OCR lines, or one 90-char line split into three. Lines past the third are noise (the MRZ is the bottom block). */
function toTriple(lines: readonly string[]): [string, string, string] | null {
  if (lines.length === 1 && lines[0]?.length === 3 * TD1_LINE_LENGTH) {
    const joined = lines[0];
    return [
      joined.slice(0, TD1_LINE_LENGTH),
      joined.slice(TD1_LINE_LENGTH, 2 * TD1_LINE_LENGTH),
      joined.slice(2 * TD1_LINE_LENGTH),
    ];
  }
  if (lines.length < 3) return null;
  const last = lines.slice(-3);
  return [last[0] as string, last[1] as string, last[2] as string];
}

/**
 * Candidate TD1 triples (each line exactly 30 characters, numeric fields corrected) for one OCR text.
 * Returns null when the shape cannot be an MRZ. Every candidate still has to pass parseIdDocument.
 */
export function mrzCandidatesFromOcr(raw: string): string[][] | null {
  const triple = toTriple(normalizeOcrText(raw));
  if (triple === null) return null;

  const lengths = triple.map((line) => line.length);
  const shortLines = lengths.filter((length) => length === TD1_LINE_LENGTH - 1).length;
  if (shortLines > MAX_SHORT_LINES) return null;
  if (lengths.some((length) => length !== TD1_LINE_LENGTH && length !== TD1_LINE_LENGTH - 1)) return null;

  const shortIndex = lengths.findIndex((length) => length === TD1_LINE_LENGTH - 1);
  // Without a short line there is one candidate. With one, each insertion point of '<' is a candidate.
  const insertionPoints = shortIndex === -1 ? [null] : Array.from({ length: TD1_LINE_LENGTH }, (_, i) => i);

  const candidates: string[][] = [];
  for (const point of insertionPoints) {
    const lines = triple.map((line, index) => {
      const padded =
        index === shortIndex && point !== null ? line.slice(0, point) + "<" + line.slice(point) : line;
      return correctNumericFields(padded, index as 0 | 1 | 2);
    });
    candidates.push(lines);
  }
  return candidates;
}
