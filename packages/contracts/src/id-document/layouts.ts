// ONE constant table for every field offset this module reads. Fix offsets here, nowhere else.
// Markers: [VERIFICAR-COM-CARTAO-REAL] = offset from a community source, not yet checked on a physical card.

/** Half-open, 0-based range: raw.slice(start, end). */
export type FieldRange = { readonly start: number; readonly end: number };

// ---- (a) PDF417 barcode, back of the yellow cédula de ciudadanía -------------------------------------------
// Source: Eitol/colombian-cedula-reader, README field table (https://github.com/Eitol/colombian-cedula-reader).
// Community reverse engineering, NOT an official Registraduria specification.
// Confidence: medium. The README does not say whether the end offset is exclusive; this table assumes it is
// (the same convention as JavaScript slice). [VERIFICAR-COM-CARTAO-REAL]
// The README also documents NUL (0x00) padding on the right of names and a possible leading '0' on the
// document number; both are handled in pdf417-cedula.ts.
export const PDF417_FIELDS = {
  documentNumber: { start: 48, end: 58 },
  firstSurname: { start: 58, end: 80 },
  secondSurname: { start: 81, end: 104 },
  firstName: { start: 104, end: 127 },
  secondName: { start: 127, end: 150 },
  /** Read only as a layout sanity check (must be 'M' or 'F'). Not part of the returned record. */
  sex: { start: 151, end: 152 },
  birthYear: { start: 152, end: 156 },
  birthMonth: { start: 156, end: 158 },
  birthDay: { start: 158, end: 160 },
} as const satisfies Record<string, FieldRange>;

/**
 * Documented in the same source but never read by this module (data minimization, Ley 1581):
 *   AFIS code            2-10
 *   Finger card          40-48   (fingerprint-related)
 *   Birth municipality   160-162 (DANE, not kept)
 *   Birth department     162-165 (DANE, not kept)
 *   Blood type / RH      166-168 [RESOLVIDO-PROVISORIO, revisao juridica pendente]
 *   Fingerprint minutiae binary block that follows the header (not kept)
 */

/** Shortest string the parser treats as a complete cédula PDF417 record (end of the last field read). */
export const PDF417_MIN_LENGTH = PDF417_FIELDS.birthDay.end;

/** Strings shorter than this are not treated as an attempted cédula barcode (they are unsupported_format). */
export const PDF417_ATTEMPT_MIN_LENGTH = 40;

// ---- (b) MRZ, ICAO Doc 9303 Part 5 TD1 (3 lines x 30 characters) -------------------------------------------
// Source: ICAO Doc 9303 Part 5, section 4.2.2 (https://www.icao.int:443/publications/Documents/9303_p5_cons_en.pdf).
// Composite check digit coverage: Part 5 section 4.2.4 (upper 6-30, middle 1-7, 9-15, 19-29).
// Ranges below are the ICAO 1-based inclusive positions converted to 0-based half-open.
export const TD1_LINE_LENGTH = 30;

export const TD1 = {
  upper: {
    documentCode: { start: 0, end: 2 },
    issuingState: { start: 2, end: 5 },
    documentNumber: { start: 5, end: 14 },
    documentNumberCheck: { start: 14, end: 15 },
  },
  middle: {
    birthDate: { start: 0, end: 6 },
    birthDateCheck: { start: 6, end: 7 },
    sex: { start: 7, end: 8 },
    expiryDate: { start: 8, end: 14 },
    expiryDateCheck: { start: 14, end: 15 },
    compositeCheck: { start: 29, end: 30 },
  },
  lower: {
    name: { start: 0, end: 30 },
  },
  /** Composite check digit input (ICAO Part 5, section 4.2.4), as slices of the three lines. */
  compositeRanges: {
    upperFrom: 5,
    middleFirst: { start: 0, end: 7 },
    middleSecond: { start: 8, end: 15 },
    middleThird: { start: 18, end: 29 },
  },
} as const;

export const MRZ_CHARSET = /^[A-Z0-9<]*$/;
