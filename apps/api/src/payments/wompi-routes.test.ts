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
  const authed = {
    resolveTenant: async () => ({
      userId: "user-1",
      copropertyId: "11111111-1111-4111-8111-111111111111",
      managementCompanyId: "mc-1",
      roles: [],
      principalKind: "human" as const,
    }),
    findIntent: async () => null,
  };

  test("currency missing or null answers 400", async () => {
    const missing = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", amountInCents: 100 }),
      config,
      authed,
    );
    expect(missing.status).toBe(400);

    const nullCurrency = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", amountInCents: 100, currency: null }),
      config,
      authed,
    );
    expect(nullCurrency.status).toBe(400);
  });

  test("currency other than COP answers 400", async () => {
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", amountInCents: 100, currency: "USD" }),
      config,
      authed,
    );
    expect(res.status).toBe(400);
  });

  const scope = { userId: "user-1", copropertyId: "11111111-1111-4111-8111-111111111111", managementCompanyId: "mc-1" };
  const ctx = { ...scope, roles: [], principalKind: "human" as const };
  const pending = { reference: "ref-1", amountInCents: 150000n, currency: "COP", status: "pending" };
  const deps = (intent: typeof pending | null, seen: unknown[] = []) => ({
    resolveTenant: async () => ctx,
    findIntent: async (s: unknown, reference: string) => {
      seen.push([s, reference]);
      return intent;
    },
  });

  test("no session answers the auth response and reads no intent", async () => {
    const denied = new Response(null, { status: 401 });
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", currency: "COP" }),
      config,
      { resolveTenant: async () => denied, findIntent: async () => { throw new Error("must not read"); } },
    );
    expect(res.status).toBe(401);
  });

  test("signs the stored amount for the caller's coproperty and ignores nothing silently", async () => {
    const seen: unknown[] = [];
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", currency: "COP" }),
      config,
      deps(pending, seen),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { amountInCents: number; signature: string; environment: string };
    expect(body.amountInCents).toBe(150000);
    expect(body.environment).toBe("sandbox");
    expect(body.signature).toMatch(/^[0-9a-f]{64}$/);
    expect(seen).toEqual([[scope, "ref-1"]]);
  });

  test("a body amount that differs from the intent answers 422", async () => {
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", currency: "COP", amountInCents: 1 }),
      config,
      deps(pending),
    );
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: "amount_mismatch" });
  });

  test("an intent that is not in the caller's tenant answers 404", async () => {
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "other-tenant-ref", currency: "COP" }),
      config,
      deps(null),
    );
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: "intent_not_found" });
  });

  test("an intent that already settled answers 409 and signs nothing", async () => {
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", currency: "COP" }),
      config,
      deps({ ...pending, status: "approved" }),
    );
    expect(res.status).toBe(409);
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

describe("wompi checkout hardening (review)", () => {
  const scope = { userId: "user-1", copropertyId: "11111111-1111-4111-8111-111111111111", managementCompanyId: "mc-1" };
  const ctx = { ...scope, roles: [], principalKind: "human" as const };
  const row = (over: Partial<{ status: string; amountInCents: bigint }>) => ({
    reference: "ref-1",
    amountInCents: 150000n,
    currency: "COP",
    status: "pending",
    ...over,
  });
  const withIntent = (intent: ReturnType<typeof row> | null) => ({
    resolveTenant: async () => ctx,
    findIntent: async () => intent,
  });

  test("auth runs before body validation: an anonymous bad body gets 401, not 400", async () => {
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", currency: "USD" }),
      config,
      { resolveTenant: async () => new Response(null, { status: 401 }), findIntent: async () => null },
    );
    expect(res.status).toBe(401);
  });

  test("declined, voided and error intents answer 409", async () => {
    for (const status of ["declined", "voided", "error"]) {
      const res = await handleWompiCheckoutSignature(
        checkoutRequest({ reference: "ref-1", currency: "COP" }),
        config,
        withIntent(row({ status })),
      );
      expect(res.status).toBe(409);
    }
  });

  test("an amount above the safe integer range answers 422 instead of a wrong signature", async () => {
    const res = await handleWompiCheckoutSignature(
      checkoutRequest({ reference: "ref-1", currency: "COP" }),
      config,
      withIntent(row({ amountInCents: 9007199254740993n })),
    );
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: "amount_too_large" });
  });
});
