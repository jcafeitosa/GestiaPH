import { describe, expect, spyOn, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { checkDigitMatches, mrzCheckDigit } from "./check-digit.ts";
import { parseIdDocument, type ParseOptions } from "./index.ts";

// All fixtures are synthetic. Names are obviously made up ("PRUEBA", "ANA", ...), document numbers are 99999999
// style values. Nothing here is real personal data.

const NOW = new Date(Date.UTC(2030, 5, 1)); // injected clock: the tests never read the real date
const OPTIONS: ParseOptions = { now: NOW };
const WITH_BIRTH: ParseOptions = { now: NOW, includeBirthDate: true }; // birth date is opt-in
const NUL = "\u0000";

// ---------------------------------------------------------------------------------------------------------------
// PDF417 fixture. Offsets are written out literally, mirroring the community README table (see layouts.ts), so a
// change to layouts.ts without a matching change to the fixture fails the tests.
type Pdf417Input = {
  docNumber?: string;
  firstSurname?: string;
  secondSurname?: string;
  firstName?: string;
  secondName?: string;
  sex?: string;
  birth?: string; // YYYYMMDD
  blood?: string; // RH is present in the barcode on purpose
  fingerprint?: string; // biometric bytes present on purpose
};

function buildPdf417(o: Pdf417Input = {}): string {
  const seg = (value: string, width: number) => {
    if (value.length > width) throw new Error("fixture field too long");
    return value.padEnd(width, NUL);
  };
  const parts = [
    "00", // [0,2)   header
    "12345678", // [2,10)  AFIS code (not read)
    NUL.repeat(30), // [10,40) header padding
    "87654321", // [40,48) finger card (not read)
    (o.docNumber ?? "99999999").padStart(10, "0"), // [48,58) document number, leading zeros
    seg(o.firstSurname ?? "PRUEBA", 22), // [58,80)
    NUL, // [80] separator
    seg(o.secondSurname ?? "TEST", 23), // [81,104)
    seg(o.firstName ?? "ANA", 23), // [104,127)
    seg(o.secondName ?? "", 23), // [127,150)
    NUL, // [150]
    o.sex ?? "F", // [151]
    (o.birth ?? "19950412").slice(0, 4), // [152,156) year
    (o.birth ?? "19950412").slice(4, 6), // [156,158) month
    (o.birth ?? "19950412").slice(6, 8), // [158,160) day
    "05", // [160,162) birth municipality (not kept)
    "001", // [162,165) birth department (not kept)
    NUL, // [165]
    seg(o.blood ?? "O+", 2), // [166,168) blood type and RH (never read)
    o.fingerprint ?? "", // minutiae block (never read)
  ];
  return parts.join("");
}

// ---------------------------------------------------------------------------------------------------------------------
// MRZ TD1 fixture built from the ICAO layout. Check digits come from the verified function (check-digit.ts).
function buildTd1(o: {
  docNumber?: string;
  birth?: string; // YYMMDD
  expiry?: string; // YYMMDD
  sex?: string;
  issuingState?: string;
  surnames?: string; // "PRUEBA<TEST"
  givenNames?: string; // "ANA<MARIA"
  overrideUpperCheck?: number;
  overrideBirthCheck?: number;
  overrideComposite?: number;
} = {}): [string, string, string] {
  const doc = (o.docNumber ?? "99999999").padEnd(9, "<");
  const docCheck = o.overrideUpperCheck ?? mrzCheckDigit(doc) ?? -1;
  const upper = `ID${o.issuingState ?? "COL"}${doc}${docCheck}`.padEnd(15, "<").padEnd(30, "<");
  const birth = o.birth ?? "950412";
  const expiry = o.expiry ?? "350101";
  const birthCheck = o.overrideBirthCheck ?? mrzCheckDigit(birth) ?? -1;
  const expiryCheck = mrzCheckDigit(expiry) ?? -1;
  const middleBody = `${birth}${birthCheck}${o.sex ?? "F"}${expiry}${expiryCheck}COL`.padEnd(29, "<");
  const composite = `${upper.slice(5, 30)}${middleBody.slice(0, 7)}${middleBody.slice(8, 15)}${middleBody.slice(18, 29)}`;
  const compositeDigit = o.overrideComposite ?? mrzCheckDigit(composite) ?? -1;
  const middle = `${middleBody}${compositeDigit}`;
  const names = `${o.surnames ?? "PRUEBA<TEST"}<<${o.givenNames ?? "ANA<MARIA"}`;
  const lower = names.padEnd(30, "<");
  return [upper, middle, lower];
}

const otherDigit = (d: number) => (d + 1) % 10;
const digitAt = (line: string, index: number) => Number(line.charAt(index));
const replaceAt = (line: string, index: number, ch: string) => line.slice(0, index) + ch + line.slice(index + 1);

describe("check digit (ICAO Doc 9303 Part 3, 4.9)", () => {
  test("reproduces the ICAO published sample values", () => {
    expect(mrzCheckDigit("D23145890")).toBe(7);
    expect(mrzCheckDigit("740812")).toBe(2);
    expect(mrzCheckDigit("120415")).toBe(9);
  });

  test("filler '<' counts as zero and letters start at 10", () => {
    expect(mrzCheckDigit("<<<")).toBe(0);
    expect(mrzCheckDigit("A")).toBe(70 % 10); // 10 * 7 = 70
  });

  test("composite of the ICAO TD1 sample is 6", () => {
    const upper = "I<UTOD231458907<<<<<<<<<<<<<<<";
    const middle = "7408122F1204159UTO<<<<<<<<<<<6";
    const composite = upper.slice(5, 30) + middle.slice(0, 7) + middle.slice(8, 15) + middle.slice(18, 29);
    expect(checkDigitMatches(composite, "6")).toBe(true);
    expect(checkDigitMatches(composite, "5")).toBe(false);
  });
});

describe("PDF417 cédula (back of the yellow card)", () => {
  test("valid record: names with ñ and accents, leading zeros removed, ISO birth date", () => {
    const raw = buildPdf417({
      docNumber: "99999999",
      firstSurname: "ÑANDÚ",
      secondSurname: "PRUEBA",
      firstName: "JÓSE",
      secondName: "ÑUÑO",
      birth: "19950412",
    });
    const result = parseIdDocument(raw, WITH_BIRTH);
    expect(result).toEqual({
      ok: true,
      record: {
        documentType: "CC",
        documentNumber: "99999999",
        firstName: "JÓSE",
        secondName: "ÑUÑO",
        firstSurname: "ÑANDÚ",
        secondSurname: "PRUEBA",
        birthDate: "1995-04-12",
        source: "pdf417_cedula",
      },
    });
  });

  test("document number keeps its digits after removing the leading zero padding", () => {
    const result = parseIdDocument(buildPdf417({ docNumber: "0000012345" }), OPTIONS);
    expect(result.ok && result.record.documentNumber).toBe("12345");
  });

  test("decomposed n + combining tilde is normalized to a single ñ", () => {
    const result = parseIdDocument(buildPdf417({ firstSurname: "NUN\u0303O" }), OPTIONS);
    expect(result.ok && result.record.firstSurname).toBe("NUÑO");
  });

  test("one-surname person: secondSurname key is absent, not undefined-valued", () => {
    const result = parseIdDocument(buildPdf417({ secondSurname: "" }), OPTIONS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect("secondSurname" in result.record).toBe(false);
    expect(result.record.firstSurname).toBe("PRUEBA");
  });

  test("one-name person: secondName key is absent", () => {
    const result = parseIdDocument(buildPdf417({ secondName: "" }), OPTIONS);
    expect(result.ok && "secondName" in result.record).toBe(false);
  });

  test("RH and fingerprint bytes present in the input never reach the record", () => {
    const raw = buildPdf417({ blood: "AB", fingerprint: "HUELLA_MARCADOR_PRUEBA_0123456789" });
    const result = parseIdDocument(raw, OPTIONS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const allowed = [
      "birthDate",
      "documentNumber",
      "documentType",
      "firstName",
      "firstSurname",
      "secondName",
      "secondSurname",
      "source",
    ];
    expect(Object.keys(result.record).every((key) => allowed.includes(key))).toBe(true);
    const json = JSON.stringify(result);
    expect(json).not.toContain("HUELLA");
    expect(json).not.toContain("AB");
    expect(json).not.toMatch(/bloodType|rh|fingerprint|afis|minutiae|sex|municipality|department/i);
  });

  test("birth date is opt-in: without includeBirthDate the record has no birthDate key", () => {
    const result = parseIdDocument(buildPdf417(), OPTIONS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect("birthDate" in result.record).toBe(false);
  });

  test("includeBirthDate false removes the birthDate key entirely", () => {
    const result = parseIdDocument(buildPdf417(), { now: NOW, includeBirthDate: false });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect("birthDate" in result.record).toBe(false);
  });

  test("impossible birth date is malformed", () => {
    expect(parseIdDocument(buildPdf417({ birth: "19951312" }), OPTIONS)).toEqual({ ok: false, error: "malformed" });
    expect(parseIdDocument(buildPdf417({ birth: "19950230" }), OPTIONS)).toEqual({ ok: false, error: "malformed" });
  });

  test("names with digits are malformed", () => {
    expect(parseIdDocument(buildPdf417({ firstName: "AN4" }), OPTIONS)).toEqual({ ok: false, error: "malformed" });
  });

  test("truncated barcode is malformed", () => {
    const full = buildPdf417();
    expect(parseIdDocument(full.slice(0, 120), OPTIONS)).toEqual({ ok: false, error: "malformed" });
  });
});

describe("MRZ TD1 (digital cédula)", () => {
  test("valid three-line MRZ: names, two-digit birth year resolved with the injected clock", () => {
    const [l1, l2, l3] = buildTd1({ birth: "950412", surnames: "PRUEBA<TEST", givenNames: "ANA<MARIA" });
    const result = parseIdDocument(`${l1}\n${l2}\n${l3}`, WITH_BIRTH);
    expect(result).toEqual({
      ok: true,
      record: {
        documentType: "CC",
        documentNumber: "99999999",
        firstName: "ANA",
        secondName: "MARIA",
        firstSurname: "PRUEBA",
        secondSurname: "TEST",
        birthDate: "1995-04-12",
        source: "mrz_td1",
      },
    });
  });

  test("the same MRZ as one 90-character line is accepted", () => {
    const [l1, l2, l3] = buildTd1();
    expect(parseIdDocument(l1 + l2 + l3, OPTIONS).ok).toBe(true);
  });

  test("two-digit year pivots on the injected clock (future years go to the previous century)", () => {
    // NOW is in 2030: yy 05 is 2005, yy 45 is 1945.
    const young = parseIdDocument(buildTd1({ birth: "050601" }).join("\n"), WITH_BIRTH);
    const old = parseIdDocument(buildTd1({ birth: "450601" }).join("\n"), WITH_BIRTH);
    expect(young.ok && young.record.birthDate).toBe("2005-06-01");
    expect(old.ok && old.record.birthDate).toBe("1945-06-01");
  });

  test("single surname: no second surname key", () => {
    const result = parseIdDocument(buildTd1({ surnames: "PRUEBA" }).join("\n"), OPTIONS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect("secondSurname" in result.record).toBe(false);
  });

  test("wrong check digit on the document number is bad_check_digit", () => {
    const [l1, l2, l3] = buildTd1();
    const wrong = replaceAt(l1, 14, String(otherDigit(digitAt(l1, 14))));
    expect(parseIdDocument([wrong, l2, l3].join("\n"), OPTIONS)).toEqual({ ok: false, error: "bad_check_digit" });
  });

  test("wrong birth date check digit is bad_check_digit", () => {
    const [l1, l2, l3] = buildTd1();
    const wrong = replaceAt(l2, 6, String(otherDigit(digitAt(l2, 6))));
    expect(parseIdDocument([l1, wrong, l3].join("\n"), OPTIONS)).toEqual({ ok: false, error: "bad_check_digit" });
  });

  test("wrong composite check digit is bad_check_digit", () => {
    const [l1, l2, l3] = buildTd1();
    const wrong = replaceAt(l2, 29, String(otherDigit(digitAt(l2, 29))));
    expect(parseIdDocument([l1, wrong, l3].join("\n"), OPTIONS)).toEqual({ ok: false, error: "bad_check_digit" });
  });

  test("a lower-case or accented character in the MRZ is malformed", () => {
    const [l1, l2, l3] = buildTd1({ surnames: "PRUEBA<TEST" });
    const lowered = replaceAt(l3, 0, "p");
    expect(parseIdDocument([l1, l2, lowered].join("\n"), OPTIONS)).toEqual({ ok: false, error: "malformed" });
    const enye = replaceAt(l3, 0, "Ñ");
    expect(parseIdDocument([l1, l2, enye].join("\n"), OPTIONS)).toEqual({ ok: false, error: "malformed" });
  });

  test("a line of 29 characters is malformed", () => {
    const [l1, l2, l3] = buildTd1();
    expect(parseIdDocument([l1, l2, l3.slice(0, 29)].join("\n"), OPTIONS)).toEqual({ ok: false, error: "malformed" });
  });

  test("a MRZ from another issuing state is unsupported_format", () => {
    const [l1, l2, l3] = buildTd1({ issuingState: "UTO" });
    expect(parseIdDocument([l1, l2, l3].join("\n"), OPTIONS)).toEqual({ ok: false, error: "unsupported_format" });
  });
});

describe("unknown or unsupported input", () => {
  test("a short URL-like payload (for example a QR) is unsupported_format", () => {
    expect(parseIdDocument("https://example.test/q?x=1", OPTIONS)).toEqual({
      ok: false,
      error: "unsupported_format",
    });
  });

  test("non-string input is unsupported_format", () => {
    expect(parseIdDocument(undefined, OPTIONS)).toEqual({ ok: false, error: "unsupported_format" });
    expect(parseIdDocument(12345, OPTIONS)).toEqual({ ok: false, error: "unsupported_format" });
  });

  test("a long string without the cédula signature is unsupported_format", () => {
    expect(parseIdDocument("A".repeat(200), OPTIONS)).toEqual({ ok: false, error: "unsupported_format" });
  });

  test("errors never echo the scanned input", () => {
    const marker = "MARCANOECO";
    const [l1, l2, l3] = buildTd1({ givenNames: marker });
    const badComposite = [l1, replaceAt(l2, 29, String(otherDigit(digitAt(l2, 29)))), l3].join("\n");
    const inputs: unknown[] = [
      `${marker}${"x".repeat(60)}`,
      buildPdf417({ firstName: `AN4${marker}` }),
      badComposite,
    ];
    for (const input of inputs) {
      const result = parseIdDocument(input, OPTIONS);
      expect(result.ok).toBe(false);
      expect(JSON.stringify(result)).not.toContain(marker);
      expect(Object.keys(result).sort()).toEqual(["error", "ok"]);
    }
    expect(parseIdDocument(badComposite, OPTIONS)).toEqual({ ok: false, error: "bad_check_digit" });
  });

  test("parsing writes nothing to the console", () => {
    const spies = [spyOn(console, "log"), spyOn(console, "error"), spyOn(console, "warn"), spyOn(console, "info")];
    try {
      parseIdDocument(buildPdf417(), OPTIONS);
      parseIdDocument("basura", OPTIONS);
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });
});

describe("purity of the id-document module", () => {
  test("no I/O, no network, no logging, no clock reads in the library sources", () => {
    const dir = import.meta.dir;
    const sources = readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    expect(sources.length).toBeGreaterThan(3);
    const forbidden = [/console\./, /\bfetch\(/, /\bprocess\./, /\bBun\./, /from\s+["']node:/, /new Date\(\)/, /Date\.now\(/];
    for (const file of sources) {
      const code = readFileSync(join(dir, file), "utf8");
      for (const pattern of forbidden) expect({ file, hit: pattern.test(code) }).toEqual({ file, hit: false });
    }
  });
});
