/**
 * Per-issuer provider selection (M13 FE). Pure; no I/O.
 * The provider is chosen per issuer (platform, administradora or condominio),
 * never globally. An unknown provider or an invalid numbering range fails closed.
 */
import { assertCalendarDate, manualDianProvider } from "./manual-dian.ts";
import {
  FiscalProviderError,
  type FiscalDocumentProvider,
  type FiscalIssuerConfig,
  type FiscalProviderKind,
  type IssuerScope,
} from "./provider.ts";

const ISSUER_SCOPES: readonly IssuerScope[] = ["platform", "administradora", "condominio"];
const NIT = /^\d{6,12}$/;
const PREFIX = /^[A-Z0-9]{1,4}$/;

export const PROVIDERS: Readonly<Record<FiscalProviderKind, FiscalDocumentProvider>> = {
  "manual-dian": manualDianProvider,
};

export function assertIssuerConfig(config: FiscalIssuerConfig): FiscalIssuerConfig {
  if (!ISSUER_SCOPES.includes(config.issuerScope)) {
    throw new FiscalProviderError("issuerScope must be platform, administradora or condominio");
  }
  if (config.tenantId.trim().length === 0) throw new FiscalProviderError("tenantId is required");
  if (!NIT.test(config.issuerNit)) throw new FiscalProviderError("issuerNit must be 6 to 12 digits");
  if (config.ofeStatus !== "ofe" && config.ofeStatus !== "no_ofe") {
    throw new FiscalProviderError("ofeStatus must be ofe or no_ofe");
  }
  if (!Object.hasOwn(PROVIDERS, config.providerKind)) {
    throw new FiscalProviderError(`unknown fiscal provider: ${String(config.providerKind)}`);
  }
  const range = config.numberingRange;
  if (!PREFIX.test(range.prefix)) {
    throw new FiscalProviderError("numbering prefix must be 1 to 4 uppercase alphanumeric characters");
  }
  if (range.from < 1n || range.to < range.from) {
    throw new FiscalProviderError("numbering range must satisfy 1 <= from <= to");
  }
  assertCalendarDate(range.validUntil, "validUntil");
  if (config.documentLimitPerPeriod !== null) {
    if (!Number.isInteger(config.documentLimitPerPeriod) || config.documentLimitPerPeriod <= 0) {
      throw new FiscalProviderError("documentLimitPerPeriod must be a positive integer or null");
    }
  }
  if (!Number.isInteger(config.contingencyDeadlineHours) || config.contingencyDeadlineHours <= 0) {
    throw new FiscalProviderError("contingencyDeadlineHours must be a positive integer");
  }
  return config;
}

/** Returns the provider configured for this issuer. Fails closed on any invalid config. */
export function resolveIssuerProvider(config: FiscalIssuerConfig): FiscalDocumentProvider {
  assertIssuerConfig(config);
  return PROVIDERS[config.providerKind];
}
