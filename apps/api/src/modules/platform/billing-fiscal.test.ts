import { describe, expect, test } from "bun:test";
import type { EmissionRecord, FiscalIssuerConfig } from "../fiscal/providers/provider.ts";
import {
  PlatformBillingFiscalError,
  platformFiscalConfigFromEnv,
  platformInvoiceToPreInvoice,
  registerPlatformInvoiceEmission,
  splitFullCredit,
  type PlatformInvoiceFiscalInput,
} from "./billing-fiscal.ts";

const issuer: FiscalIssuerConfig = {
  issuerScope: "platform",
  tenantId: "gestiaph",
  issuerNit: "900123456",
  ofeStatus: "ofe",
  providerKind: "manual-dian",
  numberingRange: { prefix: "SETP", from: 1n, to: 5000n, validUntil: "2027-12-31" },
  documentLimitPerPeriod: null,
  contingencyDeadlineHours: 48,
};

const input: PlatformInvoiceFiscalInput = {
  invoice: {
    id: "11111111-1111-4111-8111-111111111111",
    number: "GPH-202612-ABCD1234",
    period: "2026-12",
    currency: "COP",
    countryCode: "CO",
    subtotalMinor: 29_000_000n,
    taxMinor: 5_510_000n,
    totalMinor: 34_510_000n,
  },
  lines: [{ description: "Licencia plan basic 2026-12", amountMinor: 29_000_000n }],
  customer: { docType: "NIT", docNumber: "800987654", name: "Administradora Dev S.A.S." },
  taxRateBps: 1900,
  paymentMeans: "Transferencia bancaria",
  issueDate: "2026-12-11",
  issuer,
  issuerName: "GestiaPH S.A.S.",
};

describe("platformInvoiceToPreInvoice", () => {
  test("maps the platform invoice to the platform issuer's pre-invoice", () => {
    const pre = platformInvoiceToPreInvoice(input);
    expect(pre.subtotalMinor).toBe(29_000_000n);
    expect(pre.taxMinor).toBe(5_510_000n);
    expect(pre.totalMinor).toBe(34_510_000n);
    expect(pre.issuerNit).toBe(issuer.issuerNit);
    expect(pre.documentType).toBe("factura");
    expect(pre.lines).toHaveLength(1);
    expect(pre.lines[0]?.unitCode).toBe("94");
  });

  test("uses the same provider for a credit note, referencing the original", () => {
    const pre = platformInvoiceToPreInvoice({
      ...input,
      documentType: "nota_credito",
      referencedDocument: {
        prefix: "SETP",
        consecutive: "990",
        cufe: "a".repeat(96),
        issuedOn: "2026-12-11",
      },
    });
    expect(pre.documentType).toBe("nota_credito");
    expect(pre.referencedDocument?.consecutive).toBe("990");
  });

  test("refuses a copropiedad issuer: the platform issues with its own NIT", () => {
    expect(() =>
      platformInvoiceToPreInvoice({ ...input, issuer: { ...issuer, issuerScope: "condominio", tenantId: "cp-a" } }),
    ).toThrow(PlatformBillingFiscalError);
  });

  test("refuses lines that do not add up, a wrong tax and a wrong total", () => {
    expect(() =>
      platformInvoiceToPreInvoice({ ...input, lines: [{ description: "x", amountMinor: 1n }] }),
    ).toThrow(PlatformBillingFiscalError);
    expect(() =>
      platformInvoiceToPreInvoice({ ...input, invoice: { ...input.invoice, taxMinor: 1n, totalMinor: 29_000_001n } }),
    ).toThrow(PlatformBillingFiscalError);
    expect(() =>
      platformInvoiceToPreInvoice({ ...input, invoice: { ...input.invoice, totalMinor: 1n } }),
    ).toThrow(PlatformBillingFiscalError);
    expect(() => platformInvoiceToPreInvoice({ ...input, lines: [] })).toThrow(PlatformBillingFiscalError);
  });
});

describe("platformFiscalConfigFromEnv (#297 caller config)", () => {
  const fullEnv = {
    GESTIAPH_FE_NIT: "900123456",
    GESTIAPH_FE_LEGAL_NAME: "GestiaPH S.A.S.",
    GESTIAPH_FE_PREFIX: "SETP",
    GESTIAPH_FE_RANGE_FROM: "1",
    GESTIAPH_FE_RANGE_TO: "5000",
    GESTIAPH_FE_VALID_UNTIL: "2027-12-31",
    GESTIAPH_FE_PAYMENT_MEANS: "Transferencia bancaria",
  };

  test("builds the platform issuer config from a complete env", () => {
    const config = platformFiscalConfigFromEnv(fullEnv);
    expect(config?.issuerName).toBe("GestiaPH S.A.S.");
    expect(config?.paymentMeans).toBe("Transferencia bancaria");
    expect(config?.issuer).toMatchObject({
      issuerScope: "platform",
      issuerNit: "900123456",
      ofeStatus: "ofe",
      providerKind: "manual-dian",
      numberingRange: { prefix: "SETP", from: 1n, to: 5000n, validUntil: "2027-12-31" },
    });
  });

  test("any missing or invalid required value means no config (never invented)", () => {
    for (const key of Object.keys(fullEnv)) {
      expect(platformFiscalConfigFromEnv({ ...fullEnv, [key]: undefined }), key).toBeNull();
      expect(platformFiscalConfigFromEnv({ ...fullEnv, [key]: "  " }), key).toBeNull();
    }
    expect(platformFiscalConfigFromEnv({})).toBeNull();
    expect(platformFiscalConfigFromEnv({ ...fullEnv, GESTIAPH_FE_NIT: "abc" })).toBeNull();
    expect(platformFiscalConfigFromEnv({ ...fullEnv, GESTIAPH_FE_RANGE_FROM: "5000", GESTIAPH_FE_RANGE_TO: "1" })).toBeNull();
    expect(platformFiscalConfigFromEnv({ ...fullEnv, GESTIAPH_FE_RANGE_FROM: "1.5" })).toBeNull();
    expect(platformFiscalConfigFromEnv({ ...fullEnv, GESTIAPH_FE_VALID_UNTIL: "2027-02-31" })).toBeNull();
    expect(platformFiscalConfigFromEnv({ ...fullEnv, GESTIAPH_FE_PREFIX: "toolong" })).toBeNull();
  });
});

describe("splitFullCredit (#297 reversal split)", () => {
  const invoice = { subtotalMinor: 29_000_000n, taxMinor: 5_510_000n, totalMinor: 34_510_000n };

  test("a credit for the whole total splits into the exact original base and IVA", () => {
    expect(splitFullCredit(invoice, 34_510_000n)).toEqual({ baseMinor: 29_000_000n, taxMinor: 5_510_000n });
  });

  test("a partial credit has no invented IVA split", () => {
    expect(splitFullCredit(invoice, 1_000n)).toBeNull();
    expect(splitFullCredit(invoice, 34_509_999n)).toBeNull();
    expect(splitFullCredit(invoice, 0n)).toBeNull();
  });
});

describe("registerPlatformInvoiceEmission", () => {
  const record: EmissionRecord = {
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

  test("accepts a record inside the platform range and rejects a consumed one", () => {
    const pre = platformInvoiceToPreInvoice(input);
    const range = issuer.numberingRange;
    expect(registerPlatformInvoiceEmission({ issuer, preInvoice: pre, record, range, consumed: new Set() })).toEqual(record);
    expect(() =>
      registerPlatformInvoiceEmission({ issuer, preInvoice: pre, record, range, consumed: new Set(["SETP:990"]) }),
    ).toThrow();
  });
});
