// Shared types for the offline ID document parser. Pure: no I/O, no clock access, no logging.
// [RESOLVIDO-PROVISORIO, revisao juridica pendente] Ley 1581 sensitive data: the returned record is an
// allow-list (see toVisitorIdRecord in index.ts). Blood type / RH and fingerprint data are never read.

export type IdDocumentErrorCode = "unsupported_format" | "malformed" | "bad_check_digit";

/** Everything the parser keeps from a document. Built only through the allow-list in index.ts. */
export type VisitorIdRecord = {
  documentType: "CC";
  documentNumber: string;
  firstName: string;
  secondName?: string;
  firstSurname: string;
  secondSurname?: string;
  /** ISO 8601 date (YYYY-MM-DD). Optional: the caller may drop it (`includeBirthDate: false`). */
  birthDate?: string;
  source: "pdf417_cedula" | "mrz_td1";
};

export type IdDocumentResult =
  | { ok: true; record: VisitorIdRecord }
  | { ok: false; error: IdDocumentErrorCode };

export type ParseOptions = {
  /** Injected clock. Needed only to resolve the 2-digit year of an MRZ birth date. */
  now: Date;
  /** Defaults to true. When false the `birthDate` key is absent from the record. */
  includeBirthDate?: boolean;
};

/** Internal result of a format-specific parser. Never leaves this module tree except through index.ts. */
export type ParsedIdentity = {
  documentNumber: string;
  firstName: string;
  secondName?: string;
  firstSurname: string;
  secondSurname?: string;
  birthDate: string;
  source: VisitorIdRecord["source"];
};

export type IdentityOutcome =
  | { ok: true; identity: ParsedIdentity }
  | { ok: false; error: IdDocumentErrorCode };
