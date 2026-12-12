import { describe, expect, test } from "bun:test";
import {
  assertHabilitationRecord,
  canUseProduction,
  testSetComplete,
  type HabilitationRecord,
} from "./habilitacion.ts";
import { FiscalProviderError } from "./provider.ts";

const complete: HabilitationRecord = {
  rutRegistered: true,
  freeSolutionAssociated: true,
  testSet: { invoices: 2, debitNotes: 1, creditNotes: 1 },
  portalStatus: "habilitado",
  recordedBy: "op-1",
  recordedOn: "2026-12-11",
};

describe("canUseProduction: the production lock", () => {
  test("no record means production is locked", () => {
    expect(canUseProduction(null)).toBe(false);
  });

  test("only aceptado or habilitado unlock production (F1 p. 34)", () => {
    expect(canUseProduction({ ...complete, portalStatus: "habilitado" })).toBe(true);
    expect(canUseProduction({ ...complete, portalStatus: "aceptado" })).toBe(true);
    expect(canUseProduction({ ...complete, portalStatus: "en_pruebas" })).toBe(false);
    expect(canUseProduction({ ...complete, portalStatus: "pendiente" })).toBe(false);
  });

  test("RUT and free solution are both required", () => {
    expect(canUseProduction({ ...complete, rutRegistered: false })).toBe(false);
    expect(canUseProduction({ ...complete, freeSolutionAssociated: false })).toBe(false);
  });

  test("the test set needs 2 invoices, 1 debit note and 1 credit note (F1 p. 2)", () => {
    expect(canUseProduction({ ...complete, testSet: { invoices: 1, debitNotes: 1, creditNotes: 1 } })).toBe(false);
    expect(canUseProduction({ ...complete, testSet: { invoices: 2, debitNotes: 0, creditNotes: 1 } })).toBe(false);
    expect(canUseProduction({ ...complete, testSet: { invoices: 2, debitNotes: 1, creditNotes: 0 } })).toBe(false);
    expect(testSetComplete({ invoices: 3, debitNotes: 1, creditNotes: 2 })).toBe(true);
  });
});

describe("assertHabilitationRecord", () => {
  test("accepts a valid record", () => {
    expect(assertHabilitationRecord(complete)).toEqual(complete);
  });

  test("rejects an unknown portal status, a negative test count, a bad date or no operator", () => {
    expect(() => assertHabilitationRecord({ ...complete, portalStatus: "ok" as never })).toThrow(FiscalProviderError);
    expect(() =>
      assertHabilitationRecord({ ...complete, testSet: { invoices: -1, debitNotes: 1, creditNotes: 1 } }),
    ).toThrow(FiscalProviderError);
    expect(() => assertHabilitationRecord({ ...complete, recordedOn: "2026-02-31" })).toThrow(FiscalProviderError);
    expect(() => assertHabilitationRecord({ ...complete, recordedBy: " " })).toThrow(FiscalProviderError);
  });
});
