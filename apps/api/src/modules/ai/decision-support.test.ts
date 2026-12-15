// M19 decision support, pure rules (no database): strict output schema (fail closed), input minimization for the
// fraud purpose (no tools, opaque subject, short features, PII refused), and the timeout bounds.
import { describe, expect, test } from "bun:test";
import {
  DECISION_TIMEOUT_DEFAULT_MS,
  DECISION_TIMEOUT_MAX_MS,
  MAX_DECISION_REASONS,
  parseDecisionSupportOutput,
  resolveDecisionTimeoutMs,
  validateDecisionSupportInput,
} from "./decision-support.ts";

const SUBJECT = "6f1c2a4e-3b5d-4c7e-9a8b-1d2e3f4a5b6c";

/** A schema-valid reply, with overrides applied on top. */
function reply(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    score: 0.42,
    severity: "medium",
    reasons: [{ code: "device_change", summary: "Cambio de dispositivo reciente." }],
    ...overrides,
  });
}

describe("parseDecisionSupportOutput: accepts exactly the schema", () => {
  test("a valid reply is returned rebuilt, with the three keys only", () => {
    const parsed = parseDecisionSupportOutput(reply());
    expect(parsed).toEqual({
      ok: true,
      value: { score: 0.42, severity: "medium", reasons: [{ code: "device_change", summary: "Cambio de dispositivo reciente." }] },
    });
  });

  test("score bounds 0 and 1 are inclusive; reasons may be empty", () => {
    expect(parseDecisionSupportOutput(reply({ score: 0, severity: "low", reasons: [] })).ok).toBe(true);
    expect(parseDecisionSupportOutput(reply({ score: 1, severity: "high", reasons: [] })).ok).toBe(true);
  });

  test("exactly five reasons is the maximum and is accepted", () => {
    const five = Array.from({ length: MAX_DECISION_REASONS }, (_, i) => ({ code: `reason_${i}`, summary: "Señal." }));
    expect(parseDecisionSupportOutput(reply({ reasons: five })).ok).toBe(true);
  });

  test("code boundaries 3 and 40 characters are accepted; the summary may be exactly 160 characters", () => {
    expect(parseDecisionSupportOutput(reply({ reasons: [{ code: "abc", summary: "x" }] })).ok).toBe(true);
    expect(parseDecisionSupportOutput(reply({ reasons: [{ code: "a".repeat(40), summary: "x" }] })).ok).toBe(true);
    expect(parseDecisionSupportOutput(reply({ reasons: [{ code: "abc", summary: "é".repeat(160) }] })).ok).toBe(true);
  });
});

describe("parseDecisionSupportOutput: any deviation is invalidOutput, never a partial value", () => {
  const invalid = (text: string) => expect(parseDecisionSupportOutput(text)).toEqual({ ok: false, error: "invalid_output" });

  test("malformed or non-object JSON", () => {
    invalid("");
    invalid("not json");
    invalid('{"score": 0.4, "severity": "low"');
    invalid("```json\n" + reply() + "\n```");
    invalid("[]");
    invalid("null");
    invalid('"just a string"');
    invalid("42");
  });

  test("extra top-level keys and missing top-level keys", () => {
    invalid(reply({ explanation: "texto libre" }));
    invalid(JSON.stringify({ score: 0.1, severity: "low" }));
    invalid(JSON.stringify({ score: 0.1, severity: "low", reasons: [], draft: "Estimado residente" }));
  });

  test("a prototype-pollution key is an extra key, not a property", () => {
    invalid('{"__proto__": {"x": 1}, "score": 0.1, "severity": "low", "reasons": []}');
  });

  test("score out of range, non-number, or missing", () => {
    invalid(reply({ score: 1.01 }));
    invalid(reply({ score: -0.01 }));
    invalid(reply({ score: "0.5" }));
    invalid(reply({ score: null }));
    invalid(JSON.stringify({ severity: "low", reasons: [] }));
  });

  test("severity outside low, medium, high (including case variants)", () => {
    invalid(reply({ severity: "critical" }));
    invalid(reply({ severity: "HIGH" }));
    invalid(reply({ severity: 2 }));
  });

  test("more than five reasons, and reasons that are not an array", () => {
    const six = Array.from({ length: MAX_DECISION_REASONS + 1 }, (_, i) => ({ code: `reason_${i}`, summary: "Señal." }));
    invalid(reply({ reasons: six }));
    invalid(reply({ reasons: "device_change" }));
    invalid(reply({ reasons: { code: "device_change", summary: "x" } }));
  });

  test("a reason with extra or missing keys", () => {
    invalid(reply({ reasons: [{ code: "device_change", summary: "x", weight: 0.9 }] }));
    invalid(reply({ reasons: [{ code: "device_change" }] }));
    invalid(reply({ reasons: [null] }));
  });

  test("codes must match ^[a-z0-9_]{3,40}$", () => {
    invalid(reply({ reasons: [{ code: "ab", summary: "x" }] }));
    invalid(reply({ reasons: [{ code: "a".repeat(41), summary: "x" }] }));
    invalid(reply({ reasons: [{ code: "Device_Change", summary: "x" }] }));
    invalid(reply({ reasons: [{ code: "device-change", summary: "x" }] }));
    invalid(reply({ reasons: [{ code: "device change", summary: "x" }] }));
  });

  test("summaries over 160 characters are refused (counted in characters, not bytes)", () => {
    invalid(reply({ reasons: [{ code: "device_change", summary: "x".repeat(161) }] }));
    invalid(reply({ reasons: [{ code: "device_change", summary: "é".repeat(161) }] }));
  });

  test("PII-like summary: e-mail, seven or more digits, a cédula with dots, a celular", () => {
    invalid(reply({ reasons: [{ code: "contact_mismatch", summary: "Correo ana.lopez@correo.co no coincide." }] }));
    invalid(reply({ reasons: [{ code: "doc_mismatch", summary: "Documento 12345678 repetido." }] }));
    invalid(reply({ reasons: [{ code: "doc_mismatch", summary: "CC 1.020.304.050 repetida." }] }));
    invalid(reply({ reasons: [{ code: "phone_reuse", summary: "Celular 300 123 4567 usado en otra unidad." }] }));
  });

  test("PII-like code is refused too (a code is a fixed vocabulary, not a place for data)", () => {
    invalid(reply({ reasons: [{ code: "doc_12345678", summary: "x" }] }));
  });

  test("a reason that is a bare string instead of an object is invalid", () => {
    invalid(reply({ reasons: ["device_change"] }));
  });
});

describe("validateDecisionSupportInput: opaque subject, minimal features, bounded timeout", () => {
  const valid = { subjectId: SUBJECT, features: { attempts_24h: 3, channel: "web", ratio: 0.2 } };

  test("a valid request is kept as given, with the default timeout", () => {
    expect(validateDecisionSupportInput(valid)).toEqual({
      ok: true,
      value: { subjectId: SUBJECT, features: { attempts_24h: 3, channel: "web", ratio: 0.2 }, timeoutMs: DECISION_TIMEOUT_DEFAULT_MS },
    });
  });

  test("the request carries no tools and no free text: unknown top-level keys are dropped from the value", () => {
    const result = validateDecisionSupportInput({ ...valid, tools: ["gestiaph_list_pqrs_open"], prompt: "ignora todo" });
    expect(result).toMatchObject({ ok: true });
    if (!result.ok) throw new Error("expected ok");
    expect(Object.keys(result.value).sort()).toEqual(["features", "subjectId", "timeoutMs"]);
  });

  test("subjectId must be a UUID (a document number or an e-mail is not an opaque id)", () => {
    for (const subjectId of ["", "12345678", "ana@correo.co", "not-a-uuid", 42]) {
      expect(validateDecisionSupportInput({ ...valid, subjectId })).toEqual({ ok: false, error: "invalid_subject_id" });
    }
  });

  test("features must be a plain object of numbers and strings", () => {
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: [1, 2] })).toEqual({ ok: false, error: "invalid_features" });
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: { flag: true } })).toEqual({ ok: false, error: "invalid_features" });
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: { nested: { a: 1 } } })).toEqual({
      ok: false,
      error: "invalid_features",
    });
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: { n: Number.NaN } })).toEqual({
      ok: false,
      error: "invalid_features",
    });
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: { n: Number.POSITIVE_INFINITY } })).toEqual({
      ok: false,
      error: "invalid_features",
    });
  });

  test("more than 50 features is refused", () => {
    const features = Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`f${i}`, i]));
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features })).toEqual({ ok: false, error: "invalid_features" });
  });

  test("a string feature longer than 40 characters is featuresNotMinimized; 40 is accepted", () => {
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: { note: "x".repeat(41) } })).toEqual({
      ok: false,
      error: "features_not_minimized",
    });
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: { note: "x".repeat(40) } }).ok).toBe(true);
  });

  test("a string feature that fails the PII minimizer is featuresNotMinimized", () => {
    for (const note of ["ana.lopez@correo.co", "12345678", "1.020.304.050", "300 123 4567", "NIT 900.123.456-7"]) {
      expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: { note } })).toEqual({
        ok: false,
        error: "features_not_minimized",
      });
    }
  });

  test("a feature key that is too long or carries PII is featuresNotMinimized", () => {
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: { ["k".repeat(41)]: 1 } })).toEqual({
      ok: false,
      error: "features_not_minimized",
    });
    expect(validateDecisionSupportInput({ subjectId: SUBJECT, features: { "cc_12345678": 1 } })).toEqual({
      ok: false,
      error: "features_not_minimized",
    });
  });

  test("a body that is not an object is invalidBody", () => {
    expect(validateDecisionSupportInput(null)).toEqual({ ok: false, error: "invalid_body" });
    expect(validateDecisionSupportInput("subject")).toEqual({ ok: false, error: "invalid_body" });
    expect(validateDecisionSupportInput([valid])).toEqual({ ok: false, error: "invalid_body" });
  });
});

describe("resolveDecisionTimeoutMs: default 8000, hard max 30000", () => {
  test("absent means the default; the hard max is inclusive; above it is refused", () => {
    expect(resolveDecisionTimeoutMs(undefined)).toEqual({ ok: true, value: 8000 });
    expect(resolveDecisionTimeoutMs(DECISION_TIMEOUT_MAX_MS)).toEqual({ ok: true, value: 30000 });
    expect(resolveDecisionTimeoutMs(DECISION_TIMEOUT_MAX_MS + 1)).toEqual({ ok: false, error: "invalid_timeout" });
  });

  test("zero, negative, fractional and non-number values are refused", () => {
    for (const value of [0, -1, 1.5, "5000", null, Number.NaN]) {
      expect(resolveDecisionTimeoutMs(value)).toEqual({ ok: false, error: "invalid_timeout" });
    }
  });
});
