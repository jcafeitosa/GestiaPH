// Canary tests (CISO review P1 rule 4). The synthetic PDF417 below carries recognizable fake RH and fingerprint
// bytes. None of them may reach the parser's record, an error, the record sent to the API, or any console.* call.
// Every value here is made up.
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { normalizeManualDocumentNumber, parseIdDocument, type ParseOptions } from "./index.ts";

const NOW = new Date(Date.UTC(2030, 5, 1));
const OPTIONS: ParseOptions = { now: NOW };
const NUL = "\u0000";
const RH_CANARY = "ZZ";
const MINUTIAE_CANARY = "CANARY-MINUTIAE-7F3A-9C1E";
const CANARY_TOKENS = [RH_CANARY, MINUTIAE_CANARY, "CANARY"];

/** Synthetic cédula PDF417 with the RH slot and a minutiae block filled with canary bytes. */
function canaryPdf417(birth = "19950412"): string {
  const seg = (value: string, width: number) => value.padEnd(width, NUL);
  return [
    "00",
    "12345678",
    NUL.repeat(30),
    "87654321",
    "0099999999",
    seg("PRUEBA", 22),
    NUL,
    seg("TEST", 23),
    seg("ANA", 23),
    seg("", 23),
    NUL,
    "F",
    birth.slice(0, 4),
    birth.slice(4, 6),
    birth.slice(6, 8),
    "05",
    "001",
    NUL,
    RH_CANARY,
    `\u0001${MINUTIAE_CANARY}\u0002${"\u0003".repeat(40)}`,
  ].join("");
}

const UUID = "3f2b8c1e-9d4a-4b7e-8a61-2c5d0e9f7a13";

function expectNoCanary(text: string) {
  for (const token of CANARY_TOKENS) expect(text).not.toContain(token);
}

let spies: Array<{ mockRestore: () => void }> = [];
afterEach(() => {
  for (const spy of spies) spy.mockRestore();
  spies = [];
});

describe("canary (a): the parser's outputs never carry RH or minutiae", () => {
  test("the parsed record, the record sent to the API and an error JSON are free of canary bytes", () => {
    const raw = canaryPdf417();
    const result = parseIdDocument(raw, OPTIONS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoCanary(JSON.stringify(result));

    // The body the device would send for a walk-in built from the record (the minimal shape, not the raw string).
    const body = {
      document_type: "CC",
      document_number: result.record.documentNumber,
      visitor_name: `${result.record.firstName} ${result.record.firstSurname}`,
      client_event_id: UUID,
      kind: "walk_in",
    };
    expectNoCanary(JSON.stringify(body));

    const broken = parseIdDocument(canaryPdf417("19951312"), OPTIONS);
    expect(broken).toEqual({ ok: false, error: "malformed" });
    expectNoCanary(JSON.stringify(broken));
  });

  test("the parser output type has no RH or minutiae key, even with the birth date opted in", () => {
    const result = parseIdDocument(canaryPdf417(), { ...OPTIONS, includeBirthDate: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const keys = Object.keys(result.record);
    expect(keys.every((key) => !/rh|blood|minutiae|fingerprint|raw/i.test(key))).toBe(true);
  });
});

describe("canary (c): parsing writes nothing to the console", () => {
  test("a valid and an invalid canary payload produce no console output containing canary bytes", () => {
    const methods = ["log", "info", "warn", "error", "debug", "trace"] as const;
    const captured: unknown[][] = [];
    for (const method of methods) {
      spies.push(spyOn(console, method).mockImplementation((...args: unknown[]) => {
        captured.push(args);
      }));
    }
    parseIdDocument(canaryPdf417(), OPTIONS);
    parseIdDocument(canaryPdf417("19951312"), OPTIONS);
    parseIdDocument(`${canaryPdf417()}\n${MINUTIAE_CANARY}`, OPTIONS);
    normalizeManualDocumentNumber(MINUTIAE_CANARY);
    expectNoCanary(JSON.stringify(captured));
  });
});

describe("manual document number (typed at the front desk)", () => {
  test("accepts digits, drops leading zeros and trims spaces", () => {
    expect(normalizeManualDocumentNumber("0001234")).toBe("1234");
    expect(normalizeManualDocumentNumber(" 1020304050 ")).toBe("1020304050");
  });

  test("rejects letters, symbols, empty values, too many digits and non-strings", () => {
    expect(normalizeManualDocumentNumber("12A4")).toBeNull();
    expect(normalizeManualDocumentNumber("12-34")).toBeNull();
    expect(normalizeManualDocumentNumber("   ")).toBeNull();
    expect(normalizeManualDocumentNumber("12345678901")).toBeNull();
    expect(normalizeManualDocumentNumber(12345)).toBeNull();
    expect(normalizeManualDocumentNumber(undefined)).toBeNull();
  });
});
