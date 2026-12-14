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
  numberKey,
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
  documentType: "factura",
  issuerNit: "900123456",
  issuerName: "GestiaPH SAS",
  customerDocType: "NIT",
  customerDocNumber: "800987654",
  customerName: "Administradora Dev S.A.S.",
  currency: "COP",
  issueDate: "2026-12-11",
  paymentMeans: "Transferencia bancaria",
  referencedDocument: null,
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
  contingencyReference: null,
};

const contingencyRecord: EmissionRecord = {
  ...goodRecord,
  contingency: true,
  contingencyReference: { prefix: "TAL", consecutive: "77", issuedOn: "2026-12-10", cufe: "c".repeat(96) },
};

describe("taxMinorOf", () => {
  test("IVA rounds half-up in bigint minor units (P27 provisional, #297)", () => {
    expect(taxMinorOf(15_000_000n, 1900)).toBe(2_850_000n);
    expect(taxMinorOf(1n, 1900)).toBe(0n);
    expect(taxMinorOf(100n, 0)).toBe(0n);
    // 19% of 50 minor = 9.5 -> 10 half-up (floor would give 9); 19% of 5 = 0.95 -> 1.
    expect(taxMinorOf(50n, 1900)).toBe(10n);
    expect(taxMinorOf(5n, 1900)).toBe(1n);
    expect(taxMinorOf(2n, 1900)).toBe(0n);
    // Exact half at 50% rate rounds up, symmetrically with applyBps(..., "half_up").
    expect(taxMinorOf(1n, 5000)).toBe(1n);
    expect(taxMinorOf(3n, 5000)).toBe(2n);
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
    expect(pre.provider).toBe("manual-dian");
  });

  test("invoice checklist names CUFE; note checklist names CUDE and the referenced document", () => {
    expect(buildPreInvoice(input).portalChecklist.join(" ")).toContain("CUFE");
    const note = buildPreInvoice({
      ...input,
      documentType: "nota_credito",
      referencedDocument: { prefix: "SETP", consecutive: "980", cufe: "e".repeat(96), issuedOn: "2026-12-01" },
    });
    const joined = note.portalChecklist.join(" ");
    expect(joined).toContain("CUDE");
    expect(joined).toContain("prefijo SETP, número 980");
  });

  test("a credit or debit note must reference the original; an invoice must not", () => {
    expect(() => buildPreInvoice({ ...input, documentType: "nota_debito", referencedDocument: null })).toThrow(
      FiscalProviderError,
    );
    expect(() =>
      buildPreInvoice({
        ...input,
        referencedDocument: { prefix: "SETP", consecutive: "1", cufe: "e".repeat(96), issuedOn: "2026-12-01" },
      }),
    ).toThrow(FiscalProviderError);
  });

  test("rejects a bad NIT, date, currency, empty payment means and no lines", () => {
    expect(() => buildPreInvoice({ ...input, issuerNit: "90-0123" })).toThrow(FiscalProviderError);
    expect(() => buildPreInvoice({ ...input, issueDate: "2026-02-31" })).toThrow(FiscalProviderError);
    expect(() => buildPreInvoice({ ...input, currency: "cop" })).toThrow(FiscalProviderError);
    expect(() => buildPreInvoice({ ...input, paymentMeans: " " })).toThrow(FiscalProviderError);
    expect(() => buildPreInvoice({ ...input, lines: [] })).toThrow(FiscalProviderError);
  });

  test("rejects invalid lines: zero quantity, number price, empty description", () => {
    expect(() => buildPreInvoice({ ...input, lines: [{ ...firstLine, quantity: 0 }] })).toThrow(FiscalProviderError);
    expect(() =>
      buildPreInvoice({ ...input, lines: [{ ...firstLine, unitPriceMinor: 100 as unknown as bigint }] }),
    ).toThrow(FiscalProviderError);
    expect(() => buildPreInvoice({ ...input, lines: [{ ...firstLine, description: "  " }] })).toThrow(
      FiscalProviderError,
    );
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
  });

  test("accepts CUFE of exactly 96 lowercase hex (SHA-384 field, Anexo 1.9 FAD06)", () => {
    expect(validateEmissionRecord({ ...goodRecord, cufe: "a".repeat(96) }).cufe).toHaveLength(96);
    expect(() => validateEmissionRecord({ ...goodRecord, cufe: "a".repeat(95) })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, cufe: "a".repeat(97) })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, cufe: "a".repeat(64) })).toThrow(FiscalProviderError);
  });

  test("rejects a malformed fiscal code and hashes", () => {
    expect(() => validateEmissionRecord({ ...goodRecord, cufe: "xyz" })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, cufe: "A".repeat(96) })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, xmlSha256: "b".repeat(63) })).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord({ ...goodRecord, pdfSha256: "z".repeat(64) })).toThrow(FiscalProviderError);
  });

  test("talonario reference needs a 96-hex CUFE (Anexo 1.9 FAI03)", () => {
    const reference = contingencyRecord.contingencyReference;
    if (!reference) throw new Error("fixture must carry a contingency reference");
    const withCufe = (cufe: string) => ({ ...contingencyRecord, contingencyReference: { ...reference, cufe } });
    expect(() => validateEmissionRecord(withCufe("c".repeat(95)))).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord(withCufe("C".repeat(96)))).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord(withCufe(""))).toThrow(FiscalProviderError);
    expect(() => validateEmissionRecord(withCufe("c".repeat(97)))).toThrow(FiscalProviderError);
  });

  test("a contingency invoice must reference its paper invoice (Anexo 1.9 type 03, FAI02/FAI05)", () => {
    expect(validateEmissionRecord(contingencyRecord)).toEqual(contingencyRecord);
    expect(() => validateEmissionRecord({ ...goodRecord, contingency: true })).toThrow(FiscalProviderError);
    expect(() =>
      validateEmissionRecord({
        ...goodRecord,
        contingencyReference: { prefix: "TAL", consecutive: "1", issuedOn: "2026-12-10", cufe: "c".repeat(96) },
      }),
    ).toThrow(FiscalProviderError);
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
    expect(() => assertWithinRange({ ...goodRecord, consecutive: "0" }, range)).toThrow(FiscalProviderError);
  });

  test("refuses an invoice dated after the range expiry", () => {
    expect(() => assertWithinRange({ ...goodRecord, issuedOn: "2028-01-01" }, range)).toThrow(FiscalProviderError);
  });
});

describe("manualDianProvider (port)", () => {
  test("prepare and register go through the port, range included", () => {
    const pre = manualDianProvider.prepare(input);
    expect(manualDianProvider.register(pre, goodRecord, range, new Set())).toEqual(goodRecord);
  });

  test("register refuses a record outside the range", () => {
    const pre = manualDianProvider.prepare(input);
    expect(() => manualDianProvider.register(pre, { ...goodRecord, consecutive: "9999" }, range, new Set())).toThrow(
      FiscalProviderError,
    );
  });

  test("refuses a pre-invoice that belongs to another provider", () => {
    const pre = manualDianProvider.prepare(input);
    expect(() =>
      manualDianProvider.register({ ...pre, provider: "other" as never }, goodRecord, range, new Set()),
    ).toThrow(FiscalProviderError);
  });
});

describe("canMarkBilled (RN-5, RN-6, habilitation)", () => {
  test("only with the flag on, the issuer habilitado and a valid recorded emission", () => {
    expect(canMarkBilled({ fiscalFlagOn: true, habilitated: true, record: goodRecord })).toBe(true);
    expect(canMarkBilled({ fiscalFlagOn: false, habilitated: true, record: goodRecord })).toBe(false);
    expect(canMarkBilled({ fiscalFlagOn: true, habilitated: false, record: goodRecord })).toBe(false);
  });

  test("never billed without an operator record", () => {
    expect(canMarkBilled({ fiscalFlagOn: true, habilitated: true, record: null })).toBe(false);
  });
});

describe("no reuse of a consumed consecutive (#532)", () => {
  test("a consumed prefix and consecutive is refused by register", () => {
      const pre = manualDianProvider.prepare(input);
    const consumed = new Set([numberKey(goodRecord.prefix, goodRecord.consecutive)]);
    expect(() => manualDianProvider.register(pre, goodRecord, range, consumed)).toThrow(FiscalProviderError);
  });

  test("a fresh consecutive inside the range is accepted", () => {
    const pre = manualDianProvider.prepare(input);
    expect(manualDianProvider.register(pre, goodRecord, range, new Set()).consecutive).toBe(goodRecord.consecutive);
  });
});
