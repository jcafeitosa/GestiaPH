import { describe, expect, test } from "bun:test";
import {
  FiscalProviderError,
  type EmissionRecord,
  type NumberingRange,
  type PreInvoiceInput,
} from "./provider.ts";
import {
  assertWithinRange,
  buildPreInvoice,
  canMarkBilled,
  manualDianProvider,
  taxMinorOf,
  validateEmissionRecord,
} from "./manual-dian.ts";

const firstLine: PreInvoiceInput["lines"][number] = {
  description: "Suscripción mensual",
  quantity: 1,
  unitCode: "EA",
  unitPriceMinor: 15_000_000n,
  taxRateBps: 1900,
};

const input: PreInvoiceInput = {
  issuerNit: "900123456",
  issuerName: "GestiaPH SAS",
  customerDocType: "NIT",
  customerDocNumber: "800987654",
  customerName: "Administradora Dev S.A.S.",
  currency: "COP",
  issueDate: "2026-12-11",
  paymentMeans: "Transferencia bancaria",
  lines: [
    firstLine,
    { description: "Anuncio marketplace", quantity: 2, unitCode: "EA", unitPriceMinor: 5_000_000n, taxRateBps: 0 },
  ],
};

const range: NumberingRange = { prefix: "SETP", from: 1n, to: 5000n, validUntil: "2027-12-31" };

const goodRecord: EmissionRecord = {
  prefix: "SETP",
  consecutive: "990",
  cufe: "a".repeat(96),
  xmlSha256: "b".repeat(64),
  pdfSha256: "c".repeat(64),
  issuedOn: "2026-12-11",
  operatorUserId: "op-1",
  contingency: false,
};

describe("taxMinorOf", () => {
  test("rounds down in bigint minor units", () => {
    expect(taxMinorOf(15_000_000n, 1900)).toBe(2_850_000n);
    expect(taxMinorOf(1n, 1900)).toBe(0n);
    expect(taxMinorOf(100n, 0)).toBe(0n);
  });

  test("rejects rates outside 0..10000 basis points", () => {
    expect(() => taxMinorOf(100n, -1)).toThrow(FiscalProviderError);
    expect(() => taxMinorOf(100n, 10_001)).toThrow(FiscalProviderError);
    expect(() => taxMinorOf(100n, 19.5)).toThrow(FiscalProviderError);
  });
});

describe("buildPreInvoice", () => {
  test("computes subtotal, tax and total from the lines", () => {
    const pre = buildPreInvoice(input);
    expect(pre.subtotalMinor).toBe(25_000_000n);
    expect(pre.taxMinor).toBe(2_850_000n);
    expect(pre.totalMinor).toBe(27_850_000n);
    expect(pre.lines[0]?.baseMinor).toBe(15_000_000n);
    expect(pre.provider).toBe("manual-dian");
  });

  test("ships the portal checklist with the record fields the operator must bring back", () => {
    const pre = buildPreInvoice(input);
    expect(pre.portalChecklist.length).toBeGreaterThanOrEqual(5);
    const joined = pre.portalChecklist.join(" ");
    expect(joined).toContain("PFX");
    expect(joined).toContain("CUFE");
  });

  test("rejects a bad NIT, date, currency, empty payment means and no lines", () => {
    expect(() => buildPreInvoice({ ...input, issuerNit: "90-0123" })).toThrow(FiscalProviderError);
    expect(() => buildPreInvoice({ ...input, issueDate: "2026-02-31" })).toThrow(FiscalProviderError);
    expect(() => buildPreInvoice({ ...input, currency: "cop" })).toThrow(FiscalProviderError);
    expect(() => buildPreInvoice({ ...input, paymentMeans: " " })).toThrow(FiscalProviderError);
    expect(() => buildPreInvoice({ ...input, lines: [] })).toThrow(FiscalProviderError);
  });

  test("rejects invalid lines: zero quantity, number price, empty description", () => {
    const zeroQty = [{ ...firstLine, quantity: 0 }];
    expect(() => buildPreInvoice({ ...input, lines: zeroQty })).toThrow(FiscalProviderError);
    const numberPrice = [{ ...firstLine, unitPriceMinor: 100 as unknown as bigint }];
    expect(() => buildPreInvoice({ ...input, lines: numberPrice })).toThrow(FiscalProviderError);
    const noDesc = [{ ...firstLine, description: "  " }];
    expect(() => buildPreInvoice({ ...input, lines: noDesc })).toThrow(FiscalProviderError);
  });
});

describe("validateEmissionRecord", () => {
  test("accepts a complete record", () => {
    expect(validateEmissionRecord(goodRecord)).toEqual(goodRecord);
  });

  test("rejects a malformed prefix or consecutive (prefix is 1-4 alphanumeric, Res. 165 art. 11 n.4)", () => {
    expect(() => validateEmissionRecord({ ...goodRecord, prefix: "TOOLONG" })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, prefix: "set" })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, consecutive: "9-9" })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, consecutive: "" })).toThrow(FiscalProviderError);
  });

  test("rejects a malformed CUFE and hashes", () => {
    expect(() => validateEmissionRecord({ ...goodRecord, cufe: "xyz" })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, cufe: "A".repeat(96) })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, xmlSha256: "b".repeat(63) })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, pdfSha256: "z".repeat(64) })).toThrow(FiscalProviderError);
  });

  test("rejects an impossible issue date and a missing operator", () => {
    expect(() => validateEmissionRecord({ ...goodRecord, issuedOn: "2026-02-31" })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, operatorUserId: " " })).toThrow(FiscalProviderError);
  });
});

describe("assertWithinRange (numbering per issuer)", () => {
  test("accepts a number inside the issuer's range and before expiry", () => {
    expect(() => assertWithinRange(goodRecord, range)).not.toThrow();
  });

  test("refuses another prefix (another issuer's series)", () => {
    expect(() => assertWithinRange({ ...goodRecord, prefix: "OTRA" }, range)).toThrow(FiscalProviderError);
  });

  test("refuses a consecutive outside [from, to]", () => {
    expect(() => assertWithinRange({ ...goodRecord, consecutive: "5001" }, range)).toThrow(FiscalProviderError);
    expect(() => assertWithinRange({ ...goodRecord, consecutive: "0" }, { ...range, from: 1n })).toThrow(
      FiscalProviderError,
    );
  });

  test("refuses an invoice dated after the range expiry", () => {
    expect(() => assertWithinRange({ ...goodRecord, issuedOn: "2028-01-01" }, range)).toThrow(FiscalProviderError);
  });
});

describe("manualDianProvider (port)", () => {
  test("prepare and register go through the port, range included", () => {
    const pre = manualDianProvider.prepare(input);
    expect(manualDianProvider.register(pre, goodRecord, range)).toEqual(goodRecord);
  });

  test("register refuses a record outside the range", () => {
    const pre = manualDianProvider.prepare(input);
    expect(() => manualDianProvider.register(pre, { ...goodRecord, consecutive: "9999" }, range)).toThrow(
      FiscalProviderError,
    );
  });

  test("refuses a pre-invoice that belongs to another provider", () => {
    const pre = manualDianProvider.prepare(input);
    expect(() =>
      manualDianProvider.register({ ...pre, provider: "other" as never }, goodRecord, range),
    ).toThrow(FiscalProviderError);
  });
});

describe("canMarkBilled (RN-5, RN-6)", () => {
  test("only with the flag on and a valid recorded emission", () => {
    expect(canMarkBilled({ fiscalFlagOn: true, record: goodRecord })).toBe(true);
    expect(canMarkBilled({ fiscalFlagOn: false, record: goodRecord })).toBe(false);
  });

  test("never billed without an operator record", () => {
    expect(canMarkBilled({ fiscalFlagOn: true, record: null })).toBe(false);
  });
});
