// MRZ of the Colombian digital cédula (policarbonato): ICAO Doc 9303 TD1, three lines of 30 characters.
// Layout and composite rule: layouts.ts (TD1). Check digits: check-digit.ts (ICAO Part 3, 4.9).
// [VERIFICAR-COM-CARTAO-REAL] The digital cédula's exact MRZ field mapping is not confirmed in public sources.
// A Colombian document number of 10 digits does not fit the 9-character ICAO field (see layouts.ts).
// [RESOLVIDO-PROVISORIO, revisao juridica pendente] RH and biometrics are not part of the MRZ record.

import { checkDigitMatches } from "./check-digit.ts";
import { MRZ_CHARSET, TD1, TD1_LINE_LENGTH } from "./layouts.ts";
import type { IdentityOutcome } from "./types.ts";
import { normalizeDocumentNumber, toIsoDate } from "./normalize.ts";

const fail = (error: "malformed" | "unsupported_format" | "bad_check_digit"): IdentityOutcome => ({
  ok: false,
  error,
});

const slice = (line: string, range: { readonly start: number; readonly end: number }): string =>
  line.slice(range.start, range.end);

/**
 * Two-digit year: the nearest century that does not put the birth date in the future relative to `now`.
 * A birth year in the "future" pivot (yy above the current yy) belongs to the previous century.
 */
export function expandMrzYear(yy: number, now: Date): number {
  const currentYy = now.getUTCFullYear() % 100;
  const century = yy <= currentYy ? 2000 : 1900;
  return century + yy;
}

export function parseTd1(lines: readonly [string, string, string], now: Date): IdentityOutcome {
  if (lines.some((line) => line.length !== TD1_LINE_LENGTH || !MRZ_CHARSET.test(line))) return fail("malformed");
  const [upper, middle, lower] = lines;

  if (slice(upper, TD1.upper.documentCode).charAt(0) !== "I") return fail("unsupported_format");
  if (slice(upper, TD1.upper.issuingState) !== "COL") return fail("unsupported_format");

  // Check digits first: a wrong digit means the scan is corrupt, whatever the content says.
  if (!checkDigitMatches(slice(upper, TD1.upper.documentNumber), slice(upper, TD1.upper.documentNumberCheck))) {
    return fail("bad_check_digit");
  }
  if (!checkDigitMatches(slice(middle, TD1.middle.birthDate), slice(middle, TD1.middle.birthDateCheck))) {
    return fail("bad_check_digit");
  }
  if (!checkDigitMatches(slice(middle, TD1.middle.expiryDate), slice(middle, TD1.middle.expiryDateCheck))) {
    return fail("bad_check_digit");
  }
  const { compositeRanges } = TD1;
  const composite =
    upper.slice(compositeRanges.upperFrom, TD1_LINE_LENGTH) +
    slice(middle, compositeRanges.middleFirst) +
    slice(middle, compositeRanges.middleSecond) +
    slice(middle, compositeRanges.middleThird);
  const compositeDigit = slice(middle, TD1.middle.compositeCheck);
  if (!checkDigitMatches(composite, compositeDigit)) return fail("bad_check_digit");

  // Document number: ICAO fills with '<'. Digits only after the fillers are removed.
  const documentNumber = normalizeDocumentNumber(slice(upper, TD1.upper.documentNumber).replace(/</g, ""));
  if (!/^\d{1,9}$/.test(documentNumber)) return fail("malformed");

  const sex = slice(middle, TD1.middle.sex);
  if (sex !== "M" && sex !== "F") return fail("malformed");

  const birth = slice(middle, TD1.middle.birthDate);
  if (!/^\d{6}$/.test(birth)) return fail("malformed");
  const birthDate = toIsoDate(
    expandMrzYear(Number(birth.slice(0, 2)), now),
    Number(birth.slice(2, 4)),
    Number(birth.slice(4, 6)),
  );
  if (birthDate === null) return fail("malformed");

  // Name line: surnames, then "<<", then given names. Single '<' separates words inside each part.
  const separator = slice(lower, TD1.lower.name).indexOf("<<");
  if (separator <= 0) return fail("malformed");
  const nameLine = slice(lower, TD1.lower.name);
  const surnames = nameLine.slice(0, separator).split("<").filter((part) => part !== "");
  const givenNames = nameLine.slice(separator + 2).split("<").filter((part) => part !== "");
  if (surnames.length === 0 || givenNames.length === 0) return fail("malformed");
  if (![...surnames, ...givenNames].every((part) => /^[A-Z]+$/.test(part))) return fail("malformed");

  const secondSurname = surnames.slice(1).join(" ");
  const secondName = givenNames.slice(1).join(" ");
  return {
    ok: true,
    identity: {
      documentNumber,
      firstName: givenNames[0] as string,
      ...(secondName !== "" ? { secondName } : {}),
      firstSurname: surnames[0] as string,
      ...(secondSurname !== "" ? { secondSurname } : {}),
      birthDate,
      source: "mrz_td1",
    },
  };
}
