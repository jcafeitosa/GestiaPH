import { describe, expect, test } from "bun:test";
import { mrzCheckDigit } from "./check-digit.ts";
import { parseMrzOcrText, type ParseOptions } from "./index.ts";
import { mrzCandidatesFromOcr, correctNumericFields } from "./mrz-ocr.ts";

// All fixtures are synthetic: fake names ("PRUEBA", "ANA") and fake document numbers. No real personal data.
const OPTIONS: ParseOptions = { now: new Date(Date.UTC(2030, 5, 1)) };
const WITH_BIRTH: ParseOptions = { now: new Date(Date.UTC(2030, 5, 1)), includeBirthDate: true }; // opt-in

type Td1Input = { doc?: string; birth?: string; expiry?: string; sex?: string; surnames?: string; givenNames?: string };

const digit = (field: string): string => String(mrzCheckDigit(field) ?? 0);

/** Builds a valid TD1 triple from fake data. Same composite rule as the parser (ICAO Part 5, 4.2.4). */
function td1(o: Td1Input = {}): [string, string, string] {
  const doc = (o.doc ?? "10203040").padEnd(9, "<");
  const upper = `IDCOL${doc}${digit(doc)}`.padEnd(30, "<");
  const birth = o.birth ?? "950412";
  const expiry = o.expiry ?? "350101";
  const body = `${birth}${digit(birth)}${o.sex ?? "F"}${expiry}${digit(expiry)}COL`.padEnd(29, "<");
  const composite = upper.slice(5, 30) + body.slice(0, 7) + body.slice(8, 15) + body.slice(18, 29);
  const middle = body + digit(composite);
  const lower = `${o.surnames ?? "PRUEBA<TEST"}<<${o.givenNames ?? "ANA<MARIA"}`.padEnd(30, "<");
  return [upper, middle, lower];
}

const joinLines = (lines: readonly string[]): string => lines.join("\n");

function replaceAt(line: string, index: number, char: string): string {
  return line.slice(0, index) + char + line.slice(index + 1);
}

describe("MRZ OCR: clean input", () => {
  test("a clean OCR text gives the same record as the parser", () => {
    const result = parseMrzOcrText(joinLines(td1()), WITH_BIRTH);
    expect(result).toEqual({
      ok: true,
      record: {
        documentType: "CC",
        documentNumber: "10203040",
        firstName: "ANA",
        secondName: "MARIA",
        firstSurname: "PRUEBA",
        secondSurname: "TEST",
        birthDate: "1995-04-12",
        source: "mrz_td1",
      },
    });
  });

  test("spaces, CRLF line endings and lower case are normalized", () => {
    const [l1, l2, l3] = td1();
    const noisy = [`${l1.slice(0, 10)} ${l1.slice(10)}`, l2.toLowerCase(), l3].join("\r\n");
    expect(parseMrzOcrText(noisy, OPTIONS).ok).toBe(true);
  });

  test("'«' and '‹' read from the filler are '<'", () => {
    const [l1, l2, l3] = td1();
    const filled = replaceAt(replaceAt(l3, 20, "«"), 25, "‹");
    expect(parseMrzOcrText(joinLines([l1, l2, filled]), OPTIONS).ok).toBe(true);
  });

  test("the same MRZ as one 90-character string is split and accepted", () => {
    expect(parseMrzOcrText(td1().join(""), OPTIONS).ok).toBe(true);
  });

  test("a header line above the MRZ is ignored (the last three lines are the MRZ)", () => {
    expect(parseMrzOcrText(joinLines(["REPUBLICA DE COLOMBIA", ...td1()]), OPTIONS).ok).toBe(true);
  });
});

describe("MRZ OCR: confusions in numeric fields are corrected", () => {
  test("O for 0, I for 1, S for 5 and B for 8 in the document number and dates are recovered", () => {
    const [l1, l2, l3] = td1({ doc: "10203040", birth: "950812", expiry: "350101" });
    // Document number "10203040": 0 -> O. Birth "950812": 0 -> O, 8 -> B. Expiry "350101": 5 -> S, 1 -> I.
    const ocrUpper = replaceAt(replaceAt(l1, 6, "O"), 8, "O");
    // Birth "950812" sits at 0-5: index 2 is '0', 3 is '8', 4 is '1'. Expiry "350101" sits at 8-13: 9 is '5', 11 is '1'.
    const ocrMiddle = replaceAt(replaceAt(replaceAt(replaceAt(replaceAt(l2, 2, "O"), 3, "B"), 4, "I"), 9, "S"), 11, "I");
    const result = parseMrzOcrText(joinLines([ocrUpper, ocrMiddle, l3]), WITH_BIRTH);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.record.documentNumber).toBe("10203040");
    if (result.ok) expect(result.record.birthDate).toBe("1995-08-12");
  });

  test("letters in letter fields are not corrected: 'C0L' is not the issuing state", () => {
    const [l1, l2, l3] = td1();
    const wrongState = replaceAt(l1, 3, "0");
    expect(parseMrzOcrText(joinLines([wrongState, l2, l3]), OPTIONS)).toEqual({
      ok: false,
      error: "unsupported_format",
    });
  });

  test("correctNumericFields changes only the TD1 numeric positions", () => {
    // Positions 5-13 (document number) and 14 (its check digit) are numeric. The 'O' of "COL" at index 3 is a letter.
    const line = "IDCOL" + "1O2O3O4O<" + "5" + "<".repeat(14);
    expect(correctNumericFields(line, 0)).toBe("IDCOL" + "10203040<" + "5" + "<".repeat(14));
  });
});

describe("MRZ OCR: missing '<' filler", () => {
  test("a missing trailing filler on the upper line is recovered (all readings agree)", () => {
    const [l1, l2, l3] = td1();
    const dropped = l1.slice(0, 29);
    const result = parseMrzOcrText(joinLines([dropped, l2, l3]), OPTIONS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.record.documentNumber).toBe("10203040");
  });

  test("a missing filler in the optional field of the middle line is recovered", () => {
    const [l1, l2, l3] = td1();
    const dropped = l2.slice(0, 20) + l2.slice(21);
    expect(dropped.length).toBe(29);
    expect(parseMrzOcrText(joinLines([l1, dropped, l3]), OPTIONS).ok).toBe(true);
  });

  test("a missing '<' on the name line is ambiguous and rejected (names have no check digit)", () => {
    const [l1, l2, l3] = td1();
    const dropped = l3.slice(0, 29);
    expect(parseMrzOcrText(joinLines([l1, l2, dropped]), OPTIONS)).toEqual({ ok: false, error: "malformed" });
  });

  test("a missing '<' inside a check-digit field is rejected", () => {
    const [l1, l2, l3] = td1();
    const dropped = l2.slice(0, 2) + l2.slice(3);
    expect(parseMrzOcrText(joinLines([l1, dropped, l3]), OPTIONS).ok).toBe(false);
  });

  test("two short lines are malformed (the correction is bounded to one line)", () => {
    const [l1, l2, l3] = td1();
    expect(parseMrzOcrText(joinLines([l1.slice(0, 29), l2, l3.slice(0, 29)]), OPTIONS)).toEqual({
      ok: false,
      error: "malformed",
    });
  });
});

describe("MRZ OCR: rejection when check digits fail", () => {
  test("a swapped pair of digits in the document number is bad_check_digit", () => {
    const [l1, l2, l3] = td1({ doc: "12345678" });
    const swapped = l1.slice(0, 5) + "21" + l1.slice(7);
    expect(parseMrzOcrText(joinLines([swapped, l2, l3]), OPTIONS)).toEqual({ ok: false, error: "bad_check_digit" });
  });

  test("a misread digit in the expiry date is bad_check_digit", () => {
    const [l1, l2, l3] = td1();
    const misread = replaceAt(l2, 9, "9");
    expect(parseMrzOcrText(joinLines([l1, misread, l3]), OPTIONS)).toEqual({ ok: false, error: "bad_check_digit" });
  });

  test("a wrong composite digit is bad_check_digit", () => {
    const [l1, l2, l3] = td1();
    const wrong = replaceAt(l2, 29, String(((mrzCheckDigit(l2.slice(0, 29)) ?? 0) + 1) % 10));
    expect(parseMrzOcrText(joinLines([l1, wrong, l3]), OPTIONS)).toEqual({ ok: false, error: "bad_check_digit" });
  });

  test("a wrong birth date (digit changed, check digit kept) is rejected", () => {
    const [l1, l2, l3] = td1({ birth: "950412" });
    const changed = replaceAt(l2, 5, "3");
    expect(parseMrzOcrText(joinLines([l1, changed, l3]), OPTIONS).ok).toBe(false);
  });
});

describe("MRZ OCR: shape and input errors", () => {
  test("non-string input is unsupported_format", () => {
    expect(parseMrzOcrText(undefined, OPTIONS)).toEqual({ ok: false, error: "unsupported_format" });
  });

  test("a text with fewer than three lines is malformed", () => {
    expect(parseMrzOcrText("ABC\nDEF", OPTIONS)).toEqual({ ok: false, error: "malformed" });
  });

  test("a line that is far from 30 characters is malformed", () => {
    const [l1, l2, l3] = td1();
    expect(parseMrzOcrText(joinLines([l1, l2, l3.slice(0, 20)]), OPTIONS)).toEqual({ ok: false, error: "malformed" });
  });

  test("candidates: one 30-character candidate per clean text, 30 for one short line", () => {
    const [l1, l2, l3] = td1();
    expect(mrzCandidatesFromOcr(joinLines([l1, l2, l3]))).toHaveLength(1);
    expect(mrzCandidatesFromOcr(joinLines([l1.slice(0, 29), l2, l3]))).toHaveLength(30);
  });

  test("errors never echo the OCR text", () => {
    const marker = "MARCANOECO";
    const [l1, l2] = td1({ givenNames: marker });
    const result = parseMrzOcrText(joinLines([l1, l2, `${marker}${"X".repeat(20)}`]), OPTIONS);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain(marker);
  });
});
