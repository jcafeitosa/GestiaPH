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
  /**
   * Opt-in. Defaults to false: the `birthDate` key is absent from the record unless the caller passes true.
   * The front desk does not need the birth date (CISO review, P1 rule 3; M3 RN-11 is open).
   */
  includeBirthDate?: boolean;
};

/**
 * Minimal body of a walk-in registration (POST /v1/porteria/visits). The device sends only these fields; the API
 * rejects any other key with `invalid_field`. The offline queue (US-10, not built yet) must store only this shape.
 */
export type WalkInVisitorInput = {
  document_type?: "CC";
  document_number: string;
  visitor_name: string;
  client_event_id?: string;
  kind?: "walk_in";
  /** Unit that receives the visitor (uuid of a unit of the coproperty). */
  unit_id?: string;
  /** Short desk note, 1 to 80 characters. Must not hold personal data (the API cannot check it). */
  destination?: string;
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
