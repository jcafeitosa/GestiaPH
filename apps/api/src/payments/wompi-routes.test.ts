import { describe, expect, test } from "bun:test";
import type { WompiConfig } from "../wompi/config.ts";
import { handleWompiCheckoutSignature, handleWompiMerchantConfig, handleWompiWebhook } from "./wompi-routes.ts";
import type { WompiEventStore } from "./wompi-events.ts";

const config: WompiConfig = {
  environment: "sandbox",
  apiBaseUrl: "https://sandbox.wompi.co/v1",
  publicKey: "pub_test",
  privateKey: "priv_test",
  integritySecret: "integrity-secret",
  eventsSecret: "events-secret",
};

const CHECKOUT_URL = "http://localhost/v1/payments/wompi/checkout";
const WEBHOOK_URL = "http://localhost/v1/webhooks/wompi";

const checkoutRequest = (body: unknown) =>
  new Request(CHECKOUT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const webhookRequest = (data: unknown) =>
  new Request(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "transaction.updated",
      data,
      timestamp: 1530291411,
      signature: { properties: ["transaction.id"], checksum: "x" },
    }),
  });

// The shape check rejects before the store is reached; a store that fails the test if called.
const unusedStore: WompiEventStore = {
  insertIfAbsent: async () => {
    throw new Error("store must not be reached for an invalid event shape");
  },
};

describe("wompi checkout signature", () => {
  test("currency missing or null answers 400", async () => {
    const missing = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", amountInCents: 100 }),
      config,
    );
    expect(missing.status).toBe(400);

    const nullCurrency = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", amountInCents: 100, currency: null }),
      config,
    );
    expect(nullCurrency.status).toBe(400);
  });

  test("currency other than COP answers 400", async () => {
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", amountInCents: 100, currency: "USD" }),
      config,
    );
    expect(res.status).toBe(400);
  });

  test("explicit COP answers 501 and signs nothing", async () => {
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", amountInCents: 100, currency: "COP" }),
      config,
    );
    expect(res.status).toBe(501);
    expect(await res.json()).toMatchObject({ error: "payment_intents_required", message: expect.any(String) });
  });
});

describe("wompi webhook event shape", () => {
  test("data as an array answers 400 invalid_event_shape", async () => {
    const res = await handleWompiWebhook(webhookRequest([]), config, unusedStore);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("invalid_event_shape");
  });

  test("data as a string answers 400 invalid_event_shape", async () => {
    const res = await handleWompiWebhook(webhookRequest("x"), config, unusedStore);
    expect(res.status).toBe(400);
  });
});

describe("wompi webhook checksum", () => {
  test("bad checksum answers 403 and never reaches the store", async () => {
    const res = await handleWompiWebhook(
      webhookRequest({ transaction: { id: "tx-1" } }),
      config,
      unusedStore,
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "invalid_checksum" });
  });
});

describe("wompi merchant acceptance", () => {
  const merchantBody = {
    data: {
      presigned_acceptance: { acceptance_token: "accept-token", permalink: "https://example.test/a", type: "END_USER" },
      presigned_personal_data_auth: { acceptance_token: "personal-token", permalink: "https://example.test/p", type: "END_USER" },
    },
  };

  test("upstream failure answers a fixed 502 body without upstream detail", async () => {
    const server = Bun.serve({
      port: 0,
      fetch: () => new Response("upstream-detail-do-not-leak", { status: 500 }),
    });
    try {
      const res = await handleWompiMerchantConfig({
        ...config,
        apiBaseUrl: `http://127.0.0.1:${server.port}`,
      });
      expect(res.status).toBe(502);
      const text = await res.text();
      expect(JSON.parse(text)).toMatchObject({ error: "wompi_merchant_error", message: expect.any(String) });
      expect(text).not.toContain("upstream-detail");
    } finally {
      server.stop(true);
    }
  });

  test("concurrent cold requests share one upstream fetch", async () => {
    let hits = 0;
    const server = Bun.serve({
      port: 0,
      fetch: () => {
        hits++;
        return Response.json(merchantBody);
      },
    });
    try {
      const merchantConfig = { ...config, apiBaseUrl: `http://127.0.0.1:${server.port}` };
      const responses = await Promise.all(
        Array.from({ length: 5 }, () => handleWompiMerchantConfig(merchantConfig)),
      );
      expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
      expect(hits).toBe(1);
    } finally {
      server.stop(true);
    }
  });

  test("a failed cold fetch is not cached: the next call refetches", async () => {
    let hits = 0;
    const server = Bun.serve({
      port: 0,
      fetch: () => {
        hits++;
        return hits === 1 ? new Response("boom", { status: 500 }) : Response.json(merchantBody);
      },
    });
    try {
      const merchantConfig = { ...config, apiBaseUrl: `http://127.0.0.1:${server.port}` };
      const first = await handleWompiMerchantConfig(merchantConfig);
      expect(first.status).toBe(502);
      const second = await handleWompiMerchantConfig(merchantConfig);
      expect(second.status).toBe(200);
      expect(hits).toBe(2);
    } finally {
      server.stop(true);
    }
  });
});
