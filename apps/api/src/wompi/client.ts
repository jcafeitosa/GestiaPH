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

export type WompiCreateTransactionInput = {
  amount_in_cents: number;
  currency: string;
  customer_email: string;
  reference: string;
  redirect_url: string;
  acceptance_token: string;
  accept_personal_auth: string;
  payment_method?: Record<string, unknown>;
};

export type WompiTransactionResponse = {
  data: {
    id: string;
    status: string;
    reference: string;
    payment_method_type?: string;
  };
};

export class WompiClient {
  constructor(private readonly config: WompiConfig) {}

  async getMerchantAcceptance(): Promise<WompiMerchantResponse> {
    const url = `${this.config.apiBaseUrl}/merchants/${encodeURIComponent(this.config.publicKey)}`;
    const res = await fetch(url);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Wompi merchant ${res.status}: ${body.slice(0, 200)}`);
    }
    return (await res.json()) as WompiMerchantResponse;
  }

  async createTransaction(
    body: WompiCreateTransactionInput,
  ): Promise<WompiTransactionResponse> {
    const url = `${this.config.apiBaseUrl}/transactions`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.privateKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Wompi transaction ${res.status}: ${text.slice(0, 300)}`);
    }
    return (await res.json()) as WompiTransactionResponse;
  }
}