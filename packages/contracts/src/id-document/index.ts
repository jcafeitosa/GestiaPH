// Offline reader for the Colombian ID document, used at the front desk (M3 portería).
// Pure library: no network, no database, no logging, no clock (the caller passes `now`).
//
// Supported: (a) PDF417 back of the yellow cédula, (b) MRZ TD1 of the digital cédula.
// Not supported: (c) QR of the digital cédula. Its payload structure was not found in public sources, so it is
// reported as unsupported_format (the web layer maps BarcodeDetector "qr_code" to the same result).
//
// [RESOLVIDO-PROVISORIO, revisao juridica pendente] Ley 1581 sensitive data (CEO decision):
//   blood type / RH and fingerprint minutiae are never read, never returned, never persisted, never logged.
//   The record is built only through the allow-list in toVisitorIdRecord.
// Errors are codes only. No error carries the scanned input.

import { parsePdf417Cedula, hasPdf417Signature } from "./pdf417-cedula.ts";
import { PDF417_ATTEMPT_MIN_LENGTH, PDF417_MIN_LENGTH, TD1_LINE_LENGTH } from "./layouts.ts";
import { parseTd1 } from "./mrz-td1.ts";
import type {
  IdDocumentResult,
  IdentityOutcome,
  ParseOptions,
  ParsedIdentity,
  VisitorIdRecord,
} from "./types.ts";

export { isPersonName, normalizePersonName } from "./normalize.ts";

export type {
  IdDocumentErrorCode,
  IdDocumentResult,
  ParseOptions,
  VisitorIdRecord,
} from "./types.ts";

/** The only place a record is built. Adding a key here is a privacy decision, not a convenience. */
export function toVisitorIdRecord(identity: ParsedIdentity, includeBirthDate: boolean): VisitorIdRecord {
  const record: VisitorIdRecord = {
    documentType: "CC",
    documentNumber: identity.documentNumber,
    firstName: identity.firstName,
    firstSurname: identity.firstSurname,
    source: identity.source,
  };
  if (identity.secondName !== undefined) record.secondName = identity.secondName;
  if (identity.secondSurname !== undefined) record.secondSurname = identity.secondSurname;
  if (includeBirthDate) record.birthDate = identity.birthDate;
  return record;
}

const unsupported: IdentityOutcome = { ok: false, error: "unsupported_format" };
const malformed: IdentityOutcome = { ok: false, error: "malformed" };

function classify(input: unknown, now: Date): IdentityOutcome {
  if (typeof input !== "string") return unsupported;

  // MRZ: three lines (newline separated), or one 90-character line from some readers.
  const normalized = input.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  const lines = normalized.split("\n");
  if (normalized.length < PDF417_MIN_LENGTH) {
    if (lines.length === 3) return parseTd1([lines[0] as string, lines[1] as string, lines[2] as string], now);
    if (lines.length === 1 && normalized.length === 3 * TD1_LINE_LENGTH) {
      return parseTd1(
        [
          normalized.slice(0, TD1_LINE_LENGTH),
          normalized.slice(TD1_LINE_LENGTH, 2 * TD1_LINE_LENGTH),
          normalized.slice(2 * TD1_LINE_LENGTH),
        ],
        now,
      );
    }
  }

  // PDF417: short strings are not cédula barcodes at all; medium strings look like a truncated cédula barcode.
  if (input.length < PDF417_ATTEMPT_MIN_LENGTH) return unsupported;
  if (input.length < PDF417_MIN_LENGTH) return malformed;
  if (!hasPdf417Signature(input)) return unsupported;
  return parsePdf417Cedula(input);
}

/**
 * Parses one scanned ID document string. Never throws. Never includes the input in the result.
 * `now` is needed only to resolve the 2-digit year of an MRZ birth date.
 */
export function parseIdDocument(input: unknown, options: ParseOptions): IdDocumentResult {
  try {
    const outcome = classify(input, options.now);
    if (!outcome.ok) return { ok: false, error: outcome.error };
    return { ok: true, record: toVisitorIdRecord(outcome.identity, options.includeBirthDate !== false) };
  } catch {
    return { ok: false, error: "malformed" };
  }
}
