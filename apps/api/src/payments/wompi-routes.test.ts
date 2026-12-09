import { describe, expect, test } from "bun:test";
import type { WompiConfig } from "../wompi/config.ts";
import { handleWompiCheckoutSignature, handleWompiWebhook } from "./wompi-routes.ts";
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

  test("explicit COP is signed", async () => {
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", amountInCents: 100, currency: "COP" }),
      config,
    );
    expect(res.status).toBe(200);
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
