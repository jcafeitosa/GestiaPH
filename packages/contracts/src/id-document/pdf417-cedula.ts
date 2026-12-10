// PDF417 barcode of the yellow cédula de ciudadanía (back side). Layout: layouts.ts (PDF417_FIELDS).
// Pure: returns identity fields only. Blood type / RH and fingerprint data are never read here.
// [RESOLVIDO-PROVISORIO, revisao juridica pendente] RH and biometrics are out of the record (Ley 1581).

import { PDF417_FIELDS, PDF417_MIN_LENGTH } from "./layouts.ts";
import type { IdentityOutcome } from "./types.ts";
import { isPersonName, normalizeDocumentNumber, normalizePersonName, stripNulls, toIsoDate } from "./normalize.ts";

const fail = (error: "malformed"): IdentityOutcome => ({ ok: false, error });

/** Reads one field by its documented range. */
const read = (raw: string, range: { readonly start: number; readonly end: number }): string =>
  raw.slice(range.start, range.end);

/** True when the layout signature is present: sex at its documented offset is 'M' or 'F'. */
export function hasPdf417Signature(raw: string): boolean {
  const sex = read(raw, PDF417_FIELDS.sex);
  return sex === "M" || sex === "F";
}

/**
 * Parses a PDF417 string already known to carry the cédula signature (see hasPdf417Signature).
 * Every failure is reported as the generic "malformed"; the raw string is never part of the result.
 */
export function parsePdf417Cedula(raw: string): IdentityOutcome {
  if (raw.length < PDF417_MIN_LENGTH) return fail("malformed");
  if (!hasPdf417Signature(raw)) return fail("malformed");

  const documentNumber = normalizeDocumentNumber(stripNulls(read(raw, PDF417_FIELDS.documentNumber)));
  if (!/^\d{1,10}$/.test(documentNumber)) return fail("malformed");

  const year = read(raw, PDF417_FIELDS.birthYear);
  const month = read(raw, PDF417_FIELDS.birthMonth);
  const day = read(raw, PDF417_FIELDS.birthDay);
  if (!/^\d{4}$/.test(year) || !/^\d{2}$/.test(month) || !/^\d{2}$/.test(day)) return fail("malformed");
  const birthDate = toIsoDate(Number(year), Number(month), Number(day));
  if (birthDate === null) return fail("malformed");

  const firstSurname = normalizePersonName(read(raw, PDF417_FIELDS.firstSurname));
  const secondSurname = normalizePersonName(read(raw, PDF417_FIELDS.secondSurname));
  const firstName = normalizePersonName(read(raw, PDF417_FIELDS.firstName));
  const secondName = normalizePersonName(read(raw, PDF417_FIELDS.secondName));

  // A first surname and a first name are mandatory. Second surname and second name are optional (one-surname people).
  if (!isPersonName(firstSurname) || !isPersonName(firstName)) return fail("malformed");
  if (secondSurname !== "" && !isPersonName(secondSurname)) return fail("malformed");
  if (secondName !== "" && !isPersonName(secondName)) return fail("malformed");

  return {
    ok: true,
    identity: {
      documentNumber,
      firstName,
      ...(secondName !== "" ? { secondName } : {}),
      firstSurname,
      ...(secondSurname !== "" ? { secondSurname } : {}),
      birthDate,
      source: "pdf417_cedula",
    },
  };
}
