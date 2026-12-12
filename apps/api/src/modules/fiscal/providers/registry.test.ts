import { describe, expect, test } from "bun:test";
import { FiscalProviderError, type FiscalIssuerConfig } from "./provider.ts";
import { resolveIssuerProvider } from "./registry.ts";
import { manualDianProvider } from "./manual-dian.ts";

const base: FiscalIssuerConfig = {
  issuerScope: "condominio",
  tenantId: "copropiedad-A",
  issuerNit: "900123456",
  ofeStatus: "ofe",
  providerKind: "manual-dian",
  numberingRange: { prefix: "CPT", from: 1n, to: 5000n, validUntil: "2027-12-31" },
  documentLimitPerPeriod: null,
  contingencyDeadlineHours: 48,
};

describe("resolveIssuerProvider (provider chosen per issuer)", () => {
  test("each issuer resolves its own configured provider", () => {
    expect(resolveIssuerProvider(base)).toBe(manualDianProvider);
    expect(resolveIssuerProvider({ ...base, issuerScope: "administradora", tenantId: "admin-1" })).toBe(
      manualDianProvider,
    );
    expect(resolveIssuerProvider({ ...base, issuerScope: "platform", tenantId: "gestiaph" })).toBe(
      manualDianProvider,
    );
  });

  test("fails closed on an unknown provider kind", () => {
    expect(() => resolveIssuerProvider({ ...base, providerKind: "api-x" as never })).toThrow(FiscalProviderError);
  });

  test("fails closed on an unknown issuer scope, empty tenant or bad NIT", () => {
    expect(() => resolveIssuerProvider({ ...base, issuerScope: "vecinos" as never })).toThrow(FiscalProviderError);
    expect(() => resolveIssuerProvider({ ...base, tenantId: " " })).toThrow(FiscalProviderError);
    expect(() => resolveIssuerProvider({ ...base, issuerNit: "abc" })).toThrow(FiscalProviderError);
  });

  test("validates the numbering range: prefix, bounds, expiry date", () => {
    expect(() =>
      resolveIssuerProvider({ ...base, numberingRange: { ...base.numberingRange, prefix: "toolong" } }),
    ).toThrow(FiscalProviderError);
    expect(() =>
      resolveIssuerProvider({ ...base, numberingRange: { ...base.numberingRange, from: 10n, to: 5n } }),
    ).toThrow(FiscalProviderError);
    expect(() =>
      resolveIssuerProvider({ ...base, numberingRange: { ...base.numberingRange, validUntil: "2027-13-01" } }),
    ).toThrow(FiscalProviderError);
  });

  test("limits and deadlines are inputs: null limit is allowed, zero or negative is not", () => {
    expect(() => resolveIssuerProvider({ ...base, documentLimitPerPeriod: null })).not.toThrow();
    expect(() => resolveIssuerProvider({ ...base, documentLimitPerPeriod: 0 })).toThrow(FiscalProviderError);
    expect(() => resolveIssuerProvider({ ...base, contingencyDeadlineHours: 0 })).toThrow(FiscalProviderError);
  });
});
