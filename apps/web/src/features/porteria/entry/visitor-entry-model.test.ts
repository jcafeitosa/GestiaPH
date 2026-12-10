// Pure model tests: masking, validation, the walk-in body allow-list, and the retry classification.
import { describe, expect, test } from "bun:test";
import { ApiError } from "@/api/client.ts";
import {
	buildWalkInBody,
	draftFromScan,
	emptyDraft,
	isRetryableSubmitError,
	maskDocumentNumber,
	newClientEventId,
	validateEntry,
	type EntryDraft,
} from "./visitor-entry-model.ts";

const UNIT_ID = "6f1c2a3e-4b5d-4e6f-8a9b-0c1d2e3f4a5b";

const UUID_V4 =
	/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const filled: EntryDraft = {
	source: "manual",
	visitorName: "  Ana   Prueba ",
	documentNumber: "0099999999",
	unitId: UNIT_ID,
	destination: " Domicilio ",
};

describe("draftFromScan", () => {
	test("keeps only the name parts and the document number", () => {
		const draft = draftFromScan(
			{
				documentType: "CC",
				documentNumber: "99999999",
				firstName: "ANA",
				secondName: "MARIA",
				firstSurname: "PRUEBA",
				secondSurname: "TEST",
				birthDate: "1995-04-12",
				source: "pdf417_cedula",
			},
			"keyboard",
		);
		expect(draft).toEqual({
			source: "keyboard",
			visitorName: "ANA MARIA PRUEBA TEST",
			documentNumber: "99999999",
			unitId: "",
			destination: "",
		});
		expect(Object.keys(draft)).not.toContain("birthDate");
	});

	test("skips missing optional name parts", () => {
		const draft = draftFromScan(
			{
				documentType: "CC",
				documentNumber: "1",
				firstName: "ANA",
				firstSurname: "PRUEBA",
				source: "mrz_td1",
			},
			"camera",
		);
		expect(draft.visitorName).toBe("ANA PRUEBA");
	});
});

describe("maskDocumentNumber", () => {
	test("shows only the last three digits", () => {
		expect(maskDocumentNumber("1020304050")).toBe("•••••••050");
	});

	test("short numbers are fully masked", () => {
		expect(maskDocumentNumber("12")).toBe("••");
	});
});

describe("validateEntry", () => {
	test("accepts a complete draft and normalizes it", () => {
		const result = validateEntry(filled);
		expect(result).toEqual({
			ok: true,
			value: {
				visitorName: "Ana Prueba",
				documentNumber: "99999999",
				unitId: UNIT_ID,
				destination: "Domicilio",
			},
		});
	});

	test("reports every field that needs attention", () => {
		const result = validateEntry(emptyDraft());
		expect(result).toEqual({
			ok: false,
			errors: ["visitorName", "documentNumber", "unitId"],
		});
	});

	test("rejects a document number with letters or more than 10 digits", () => {
		expect(validateEntry({ ...filled, documentNumber: "12A" })).toEqual({
			ok: false,
			errors: ["documentNumber"],
		});
		expect(validateEntry({ ...filled, documentNumber: "12345678901" })).toEqual(
			{ ok: false, errors: ["documentNumber"] },
		);
	});

	test("rejects a destination above the limit (80, as the API)", () => {
		expect(validateEntry({ ...filled, destination: "x".repeat(81) })).toEqual({
			ok: false,
			errors: ["destination"],
		});
	});
});

describe("buildWalkInBody", () => {
	test("uses only the walk-in allow-list keys", () => {
		const valid = validateEntry(filled);
		if (!valid.ok) throw new Error("fixture must be valid");
		const body = buildWalkInBody(
			valid.value,
			"11111111-2222-4333-8444-555555555555",
		);
		expect(Object.keys(body).sort()).toEqual(
			[
				"client_event_id",
				"document_number",
				"document_type",
				"destination",
				"kind",
				"unit_id",
				"visitor_name",
			].sort(),
		);
		expect(body).toEqual({
			kind: "walk_in",
			document_type: "CC",
			document_number: "99999999",
			visitor_name: "Ana Prueba",
			client_event_id: "11111111-2222-4333-8444-555555555555",
			unit_id: UNIT_ID,
			destination: "Domicilio",
		});
	});

	test("omits destination when it is empty and still sends unit_id", () => {
		const valid = validateEntry({ ...filled, destination: "" });
		if (!valid.ok) throw new Error("fixture must be valid");
		const body = buildWalkInBody(valid.value, "id");
		expect(body).not.toHaveProperty("destination");
		expect(body.unit_id).toBe(UNIT_ID);
	});
});

describe("newClientEventId", () => {
	test("creates a fresh UUID v4 on every call", () => {
		const a = newClientEventId();
		const b = newClientEventId();
		expect(a).toMatch(UUID_V4);
		expect(b).toMatch(UUID_V4);
		expect(a).not.toBe(b);
	});
});

describe("isRetryableSubmitError", () => {
	test("network failures are retryable", () => {
		expect(isRetryableSubmitError(new TypeError("Failed to fetch"))).toBe(true);
	});

	test("server errors and throttling are retryable", () => {
		expect(
			isRetryableSubmitError(new ApiError(503, "document_storage_unavailable")),
		).toBe(true);
		expect(isRetryableSubmitError(new ApiError(429))).toBe(true);
	});

	test("refusals are not retryable", () => {
		expect(isRetryableSubmitError(new ApiError(400, "invalid_field"))).toBe(
			false,
		);
		expect(isRetryableSubmitError(new ApiError(403, "forbiddenRole"))).toBe(
			false,
		);
	});
});
