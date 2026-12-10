// Pure normalization helpers shared by the PDF417 and MRZ parsers.

/** Returns YYYY-MM-DD when year/month/day form a real calendar date (no rollover), otherwise null. */
export function toIsoDate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Removes NUL padding (PDF417 names are right-padded with 0x00). */
export function stripNulls(value: string): string {
  return value.split("\u0000").join("");
}

/** Document numbers are digits; a leading '0' padding is removed (at least one digit must remain to validate). */
export function normalizeDocumentNumber(value: string): string {
  return value.replace(/^0+(?=\d)/, "");
}

/** Accepts letters (including ñ and accents), spaces, apostrophes and hyphens. Rejects digits and symbols. */
const PERSON_NAME = /^\p{L}+(?:[ '-]\p{L}+)*$/u;

/** Names keep their Spanish characters: NFC so that a decomposed "n + combining tilde" becomes "ñ". */
export function normalizePersonName(value: string): string {
  return stripNulls(value).normalize("NFC").replace(/\s+/g, " ").trim();
}

export function isPersonName(value: string): boolean {
  return PERSON_NAME.test(value);
}
