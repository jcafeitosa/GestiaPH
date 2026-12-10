// M72 request validation (es-CO messages) and event payload builders. Validation returns field errors only:
// no submitted document, scan or reason text is echoed back.
import { describe, expect, test } from "bun:test";
import { EVENT_TYPE_PATTERN } from "../../events/event-store.ts";
import {
  messageFor,
  parseAuthorizationRequest,
  parseGateBody,
  parseRevokeBody,
  parseDocumentBody,
} from "./worker-authorization-requests.ts";
import {
  WORKER_EVENT_TYPES,
  authorizationApprovedEvent,
  authorizationRequestedEvent,
  authorizationRevokedEvent,
  visitDeniedEvent,
  visitEnteredEvent,
  visitExitedEvent,
} from "./worker-authorization-events.ts";
import { randomUUID } from "node:crypto";

const NOW = new Date("2030-06-03T15:00:00Z");
const validBody = () => ({
  unit_id: "unit-a1",
  document_type: "CC",
  document_number: "1020304050",
  first_name: "Ana",
  first_surname: "Prueba",
  service_type: "domestica",
  valid_from: "2030-06-01",
  valid_to: "2030-06-30",
  weekdays: [1, 2, 3, 4, 5],
  window_start: "08:00",
  window_end: "18:00",
});

describe("parseAuthorizationRequest", () => {
  test("a complete body becomes the service input: weekday mask, minutes, normalized number", () => {
    const r = parseAuthorizationRequest({ ...validBody(), document_number: "01020.304050", supplier_id: null });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.weekdays).toBe(0b0111110);
    expect(r.value.window).toEqual({ startMinute: 480, endMinute: 1080 });
    expect(r.value.documentNumber).toBe("1020304050");
    expect(r.value.secondName).toBeNull();
    expect(r.value.supplierId).toBeNull();
  });

  test("every bad field is reported with an es-CO message, and the document is not echoed", () => {
    const r = parseAuthorizationRequest({
      ...validBody(),
      unit_id: "",
      document_type: "XX",
      document_number: "12",
      service_type: "chofer",
      valid_from: "2030-02-30",
      weekdays: [7],
      window_start: "25:00",
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.map((e) => e.field).sort()).toEqual(
      ["document_number", "document_type", "service_type", "unit_id", "valid_from", "weekdays", "window"].sort(),
    );
    for (const e of r.errors) expect(e.message).not.toContain("12");
  });

  test("a non-object body is refused", () => {
    expect(parseAuthorizationRequest("x")).toMatchObject({ ok: false });
  });

  test("duplicate weekdays are tolerated; an empty list is refused", () => {
    expect(parseAuthorizationRequest({ ...validBody(), weekdays: [1, 1, 2] }).ok).toBe(true);
    expect(parseAuthorizationRequest({ ...validBody(), weekdays: [] })).toMatchObject({ ok: false });
  });
});

describe("parseDocumentBody (P1: the device sends parsed fields only)", () => {
  const doc = () => ({
    document_type: "CC",
    document_number: "1020304050",
    first_name: "Ana",
    first_surname: "Prueba",
    reader: "pdf417_cedula",
  });

  test("the parsed minimal fields are accepted and normalized", () => {
    const r = parseDocumentBody({ ...doc(), document_number: "01020.304050", second_name: "María", client_event_id: randomUUID() });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.documentNumber).toBe("1020304050");
    expect(r.value.secondName).toBe("María");
    expect(r.value.secondSurname).toBeNull();
    expect(r.value.reader).toBe("pdf417_cedula");
  });

  test("manual typing works for every document type, and the reader can be manual", () => {
    expect(parseDocumentBody({ ...doc(), reader: "manual", document_type: "CE", document_number: "AB12CD34" }).ok).toBe(true);
    expect(parseDocumentBody({ ...doc(), reader: "manual" }).ok).toBe(true);
  });

  test("a scanner reader is refused for a non-cédula document type", () => {
    expect(parseDocumentBody({ ...doc(), document_type: "PA", document_number: "AB12CD34" })).toMatchObject({ ok: false });
  });

  test("CC numbers must be digits within the length range; a non-CC number keeps the general format", () => {
    expect(parseDocumentBody({ ...doc(), document_number: "12ab56" })).toMatchObject({ ok: false, errors: [{ field: "document_number" }] });
    expect(parseDocumentBody({ ...doc(), document_number: "123" })).toMatchObject({ ok: false, errors: [{ field: "document_number" }] });
    expect(parseDocumentBody({ ...doc(), document_number: "12" , reader: "manual", document_type: "PA"})).toMatchObject({ ok: false });
  });

  test("names keep Spanish letters and reject digits or symbols", () => {
    expect(parseDocumentBody({ ...doc(), first_name: "José Ñúñez" }).ok).toBe(true);
    expect(parseDocumentBody({ ...doc(), first_name: "Ana2" })).toMatchObject({ ok: false, errors: [{ field: "first_name" }] });
  });

  test("birth_date, blood type, RH, minutiae, raw and photo are refused as invalid_field", () => {
    for (const key of ["raw", "rh", "minutiae", "birth_date", "blood_type", "photo", "scan"]) {
      const r = parseDocumentBody({ ...doc(), [key]: "x" });
      expect(r).toEqual({ ok: false, errors: [{ field: "invalid_field", message: expect.any(String) }] });
    }
  });

  test("a non-object body is refused", () => {
    expect(parseDocumentBody("CC 1020304050")).toMatchObject({ ok: false });
  });
});

describe("canary: values sent outside the schema never reach the result", () => {
  const CANARY_RAW = "ZZ+CANARY-RH";
  const CANARY_MINUTIAE = "CANARY-MINUTIAE";

  test("extra fields with canary values are refused and no canary appears in the result", () => {
    const r = parseDocumentBody({
      document_type: "CC",
      document_number: "1020304050",
      first_name: "Ana",
      first_surname: "Prueba",
      reader: "pdf417_cedula",
      raw: `PubDSK_1|${CANARY_RAW}`,
      rh: CANARY_RAW,
      minutiae: CANARY_MINUTIAE,
      birth_date: "2001-01-01",
      blood_type: CANARY_RAW,
      photo: CANARY_MINUTIAE,
    });
    expect(r.ok).toBe(false);
    const dump = JSON.stringify(r);
    expect(dump).not.toContain("CANARY");
    expect(dump).not.toContain("ZZ+");
  });

  test("a scan string in a field is refused without echo", () => {
    const scan = `PubDSK_1|1020304050|${CANARY_RAW}`;
    const r = parseDocumentBody({ document_type: "CC", document_number: scan, first_name: scan, first_surname: "Prueba", reader: "manual" });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).not.toContain("CANARY");
    expect(JSON.stringify(r)).not.toContain("1020304050");
  });
});

describe("parseGateBody", () => {
  const base = () => ({ client_event_id: randomUUID(), authorization_id: "auth-1", reader: "pdf417_cedula" });

  test("client_event_id is required and must be a UUID (offline idempotency)", () => {
    expect(parseGateBody({ ...base(), client_event_id: undefined }, { withReason: false })).toMatchObject({ ok: false });
    expect(parseGateBody({ ...base(), client_event_id: "not-a-uuid" }, { withReason: false })).toMatchObject({ ok: false });
    expect(parseGateBody(base(), { withReason: false }).ok).toBe(true);
  });

  test("the reader is one of the three known readers", () => {
    expect(parseGateBody({ ...base(), reader: "huella" }, { withReason: false })).toMatchObject({ ok: false });
  });

  test("an exception needs a reason in es-CO", () => {
    const r = parseGateBody({ ...base(), reason: "   " }, { withReason: true });
    expect(r).toMatchObject({ ok: false, errors: [{ field: "reason", message: "Escriba el motivo." }] });
  });
});

describe("parseRevokeBody", () => {
  test("the administration must give a reason; the resident may omit it", () => {
    expect(parseRevokeBody({}, { adminRequired: true })).toMatchObject({ ok: false });
    expect(parseRevokeBody({}, { adminRequired: false })).toEqual({ ok: true, value: null });
    expect(parseRevokeBody({ reason: " Dejó la obra " }, { adminRequired: true })).toEqual({ ok: true, value: "Dejó la obra" });
  });
});

describe("messages", () => {
  test("service codes map to es-CO text and unknown codes fall back", () => {
    expect(messageFor("reason_required")).toBe("Escriba el motivo.");
    expect(messageFor("something_else")).toBe("No pudimos completar la operación. Intente de nuevo.");
  });
});

describe("event payloads (ADR-024 type pattern, no document, no RH, no biometrics)", () => {
  const facts = { authorizationId: "auth-1", workerId: "worker-1", unitId: "unit-1", occurredAt: NOW };
  const all = [
    authorizationRequestedEvent({ ...facts, serviceType: "domestica", validFrom: "2030-06-01", validTo: "2030-06-30", approvalMode: "auto", status: "approved", requestedByUserId: "u-1" }),
    authorizationApprovedEvent({ ...facts, approvalMode: "admin", decidedByUserId: "u-admin" }),
    authorizationRevokedEvent({ ...facts, revokedBy: "resident", revokedByUserId: "u-1" }),
    visitEnteredEvent({ ...facts, reader: "pdf417_cedula", exception: true, denialReason: "outside_window", actorUserId: "u-port" }),
    visitExitedEvent({ ...facts, trigger: "auto_exit", actorUserId: null }),
    visitDeniedEvent({ ...facts, reason: "revoked", reader: "manual", actorUserId: "u-port" }),
  ];

  test("every type follows the <context>.<aggregate>.<fact>.v<n> pattern and is one of the six M72 types", () => {
    expect(new Set(Object.values(WORKER_EVENT_TYPES)).size).toBe(6);
    for (const e of all) {
      expect(EVENT_TYPE_PATTERN.test(e.type)).toBe(true);
      expect(Object.values(WORKER_EVENT_TYPES) as string[]).toContain(e.type);
    }
  });

  test("no payload carries document, names, RH, biometric or lookup material", () => {
    const dump = JSON.stringify(all.map((e) => e.payload));
    expect(dump).not.toMatch(/document|lookup|rh|blood|finger|biomet|name|surname|sealed|hmac/i);
  });
});
