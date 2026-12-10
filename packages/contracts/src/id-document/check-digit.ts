// ICAO Doc 9303 Part 3, section 4.9: weights 7, 3, 1 repeating; digits take their value, A-Z take 10-35,
// the filler '<' counts as 0; check digit = sum mod 10.
// Verified against the Part 3 sample values: "D23145890" -> 7, "740812" -> 2, "120415" -> 9.
// Source: https://icao.int/publications/Documents/9303_p3_cons_en.pdf

const WEIGHTS = [7, 3, 1] as const;

/** Value of one MRZ character, or null when the character is outside the MRZ set (A-Z, 0-9, '<'). */
export function mrzCharValue(c: string): number | null {
  if (c === "<") return 0;
  if (c >= "0" && c <= "9") return c.charCodeAt(0) - 48;
  if (c >= "A" && c <= "Z") return c.charCodeAt(0) - 55;
  return null;
}

/** Check digit for a field, or null if the field contains a character outside the MRZ set. */
export function mrzCheckDigit(field: string): number | null {
  let sum = 0;
  for (let i = 0; i < field.length; i++) {
    const value = mrzCharValue(field.charAt(i));
    if (value === null) return null;
    sum += value * (WEIGHTS[i % WEIGHTS.length] ?? 0);
  }
  return sum % 10;
}

/** True when `digit` is the check digit of `field`. False for any invalid input. */
export function checkDigitMatches(field: string, digit: string): boolean {
  if (digit.length !== 1 || digit < "0" || digit > "9") return false;
  return mrzCheckDigit(field) === digit.charCodeAt(0) - 48;
}
