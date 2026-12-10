import type { WompiConfig } from "./config.ts";

export type WompiMerchantPresignedAcceptance = {
  acceptance_token: string;
  permalink: string;
  type: string;
};

export type WompiMerchantResponse = {
  data: {
    presigned_acceptance: WompiMerchantPresignedAcceptance;
    presigned_personal_data_auth: WompiMerchantPresignedAcceptance;
  };
};

const WOMPI_REQUEST_TIMEOUT_MS = 10_000;
/** Acceptance tokens are long-lived; a short cache avoids a Wompi round trip per checkout. */
const MERCHANT_CACHE_TTL_MS = 10 * 60_000;

export class WompiClient {
  private merchantCache: { value: WompiMerchantResponse; expiresAt: number } | undefined;
  private inFlight: Promise<WompiMerchantResponse> | undefined;

  constructor(private readonly config: WompiConfig) {}

  /**
   * Caches successful responses only; failures are retried on the next call.
   * Concurrent cold calls share one upstream request.
   */
  async getMerchantAcceptance(): Promise<WompiMerchantResponse> {
    const cached = this.merchantCache;
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    this.inFlight ??= this.fetchMerchantAcceptance().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  private async fetchMerchantAcceptance(): Promise<WompiMerchantResponse> {
    const url = `${this.config.apiBaseUrl}/merchants/${encodeURIComponent(this.config.publicKey)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(WOMPI_REQUEST_TIMEOUT_MS) });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Wompi merchant ${res.status}: ${body.slice(0, 200)}`);
    }
    const value = (await res.json()) as WompiMerchantResponse;
    this.merchantCache = { value, expiresAt: Date.now() + MERCHANT_CACHE_TTL_MS };
    return value;
  }
}
