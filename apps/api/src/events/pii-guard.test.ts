import { describe, expect, test } from "bun:test";
import { assertNoPiiInPayload, PiiInPayloadError } from "./pii-guard.ts";

describe("assertNoPiiInPayload", () => {
  test("accepts identifiers, amounts and enums", () => {
    expect(() => assertNoPiiInPayload({ coefficient: 0.125, unit_id: "u1", status: "open" })).not.toThrow();
  });

  test("rejects a default forbidden key at the top level", () => {
    expect(() => assertNoPiiInPayload({ email: "a@b.co" })).toThrow(PiiInPayloadError);
  });

  test("matches keys case-insensitively and ignoring _, - and spaces", () => {
    expect(() => assertNoPiiInPayload({ Email: "x" })).toThrow(PiiInPayloadError);
    expect(() => assertNoPiiInPayload({ Document_Number: "1" })).toThrow(PiiInPayloadError);
    expect(() => assertNoPiiInPayload({ "document-number": "1" })).toThrow(PiiInPayloadError);
    expect(() => assertNoPiiInPayload({ documentNumber: "1" })).toThrow(PiiInPayloadError);
  });

  test("scans nested objects and arrays and reports the path", () => {
    const payload = { unit: { owners: [{ id: "1" }, { correo: "a@b.co" }] } };
    try {
      assertNoPiiInPayload(payload);
      throw new Error("expected PiiInPayloadError");
    } catch (err) {
      expect(err).toBeInstanceOf(PiiInPayloadError);
      expect((err as PiiInPayloadError).path).toBe("payload.unit.owners[1]");
      expect((err as PiiInPayloadError).key).toBe("correo");
    }
  });

  test("matches exact keys, not substrings", () => {
    expect(() => assertNoPiiInPayload({ username_hash: "x", filename: "f.pdf", voice: "x" })).not.toThrow();
  });

  test("flags the vote 'choice' key", () => {
    expect(() => assertNoPiiInPayload({ vote: { choice: "si" } })).toThrow(PiiInPayloadError);
  });

  test("extra keys are added to the defaults, never replace them", () => {
    expect(() => assertNoPiiInPayload({ placa: "ABC123" }, ["placa"])).toThrow(PiiInPayloadError);
    expect(() => assertNoPiiInPayload({ email: "x" }, ["placa"])).toThrow(PiiInPayloadError);
    expect(() => assertNoPiiInPayload({ placa: "ABC123" })).not.toThrow();
  });

  test("handles null and primitives", () => {
    expect(() => assertNoPiiInPayload(null)).not.toThrow();
    expect(() => assertNoPiiInPayload("email")).not.toThrow();
  });
});
