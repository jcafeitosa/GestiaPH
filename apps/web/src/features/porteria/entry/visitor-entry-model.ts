// Pure model of the porteria visitor entry (walk-in). No React, no I/O except through the injected sender.
// Privacy: a scan is reduced to an allow-list of fields (name, document number). Birth date, RH and any raw scan text
// are never copied here, and the body sent to the API is built only from this model.
import {
	normalizeManualDocumentNumber,
	type IdDocumentResult,
	type VisitorIdRecord,
	type WalkInVisitorInput,
} from "@gestiaph/contracts/id-document";
import type { IdDocumentSource } from "@/hooks/use-id-document-capture.ts";
import { ApiError } from "@/api/client.ts";

export type EntrySource = IdDocumentSource | "manual";

export type EntryDraft = {
	source: EntrySource;
	visitorName: string;
	documentNumber: string;
	unitCode: string;
	destination: string;
};

export type EntryField =
	| "visitorName"
	| "documentNumber"
	| "unitCode"
	| "destination";

export const ENTRY_LIMITS = {
	visitorName: 120,
	destination: 120,
	/** The API accepts `reason` up to 200 characters; unit and destination are sent inside it. */
	reason: 200,
} as const;

export function emptyDraft(source: EntrySource = "manual"): EntryDraft {
	return {
		source,
		visitorName: "",
		documentNumber: "",
		unitCode: "",
		destination: "",
	};
}

/**
 * Reduces a scanned record to the front-desk fields. Only named keys are read, so a birth date (if the parser was
 * ever asked for one) and anything else on the record stay behind.
 */
export function draftFromScan(
	record: VisitorIdRecord,
	source: IdDocumentSource,
): EntryDraft {
	const parts = [
		record.firstName,
		record.secondName,
		record.firstSurname,
		record.secondSurname,
	];
	return {
		source,
		visitorName: parts
			.filter(
				(part): part is string => typeof part === "string" && part.length > 0,
			)
			.join(" "),
		documentNumber: record.documentNumber,
		unitCode: "",
		destination: "",
	};
}

/** Shows only the last three digits. The full number is kept in the draft for submission, not for display. */
export function maskDocumentNumber(documentNumber: string): string {
	if (documentNumber.length <= 3) return "•".repeat(documentNumber.length);
	return "•".repeat(documentNumber.length - 3) + documentNumber.slice(-3);
}

export type EntryValidation =
	| { ok: true; value: EntryInput }
	| { ok: false; errors: EntryField[] };

export type EntryInput = {
	visitorName: string;
	documentNumber: string;
	unitCode: string;
	destination: string;
};

/** Checks the draft. Returns the trimmed, normalized values, or the fields that need attention. */
export function validateEntry(draft: EntryDraft): EntryValidation {
	const errors: EntryField[] = [];
	const visitorName = draft.visitorName.trim().replace(/\s+/g, " ");
	if (visitorName.length === 0 || visitorName.length > ENTRY_LIMITS.visitorName)
		errors.push("visitorName");
	const documentNumber = normalizeManualDocumentNumber(draft.documentNumber);
	if (documentNumber === null) errors.push("documentNumber");
	const unitCode = draft.unitCode.trim();
	if (unitCode.length === 0) errors.push("unitCode");
	const destination = draft.destination.trim();
	if (destination.length > ENTRY_LIMITS.destination) errors.push("destination");
	if (errors.length > 0 || documentNumber === null)
		return { ok: false, errors };
	return {
		ok: true,
		value: { visitorName, documentNumber, unitCode, destination },
	};
}

/**
 * Body of POST /v1/porteria/visits for a walk-in. Only the keys the API allow-lists are used. The unit and the
 * destination travel in `reason`, the one free-text key the API accepts (the API does not store it yet).
 */
export function buildWalkInBody(
	input: EntryInput,
	clientEventId: string,
): WalkInVisitorInput {
	const reason =
		input.destination.length > 0
			? `Unidad ${input.unitCode} - ${input.destination}`
			: `Unidad ${input.unitCode}`;
	return {
		kind: "walk_in",
		document_type: "CC",
		document_number: input.documentNumber,
		visitor_name: input.visitorName,
		client_event_id: clientEventId,
		reason: reason.slice(0, ENTRY_LIMITS.reason),
	};
}

/** UUID v4 for `client_event_id`. Falls back to getRandomValues where randomUUID is missing (non-secure origins). */
export function newClientEventId(): string {
	if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
	bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
	const hex = Array.from(bytes, (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Whether a failed submit may be retried later with the same client_event_id. Network failures (no ApiError) and
 * server or throttling errors may; a 4xx is a refusal and retrying it would fail the same way.
 */
export function isRetryableSubmitError(error: unknown): boolean {
	if (!(error instanceof ApiError)) return true;
	return error.status >= 500 || error.status === 408 || error.status === 429;
}

/** Message code for a scan or MRZ failure. Codes come from the hook; no text read from the document reaches here. */
export function scanResultError(
	result: Extract<IdDocumentResult, { ok: false }>,
): string {
	return result.error;
}
