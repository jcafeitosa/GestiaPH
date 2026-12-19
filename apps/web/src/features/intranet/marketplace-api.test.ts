import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { ApiError } from "@/api/client.ts";
import { isMarketplaceUnavailable, sendContactRequest } from "./marketplace-api.ts";

let realFetch: typeof fetch;
let priorLocalStorage: PropertyDescriptor | undefined;
// The stub is scoped to this file: bun runs the test files in one process, so a global left here is read by the next file.
beforeAll(() => {
  realFetch = globalThis.fetch;
  priorLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  });
});
afterAll(() => {
  if (priorLocalStorage) Object.defineProperty(globalThis, "localStorage", priorLocalStorage);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("M27 marketplace client", () => {
  test("contact request carries Idempotency-Key and the intranet origin, and the profile id is encoded in the path", async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      return new Response(
        JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", profile_id: "22222222-2222-4222-8222-222222222222", channel: "contact", requested_at: "2026-01-01T00:00:00Z" }),
        { status: 201, headers: { "content-type": "application/json" } },
      );
    }) as unknown as typeof fetch;
    const res = await sendContactRequest("c1", "22222222-2222-4222-8222-222222222222", { channel: "contact" }, "key-1");
    expect(res.channel).toBe("contact");
    expect(seen).toHaveLength(1);
    const call = seen[0];
    if (!call) throw new Error("sendContactRequest did not call fetch");
    expect(call.url).toBe("/v1/coproperties/c1/vitrine/professionals/22222222-2222-4222-8222-222222222222/contact-requests");
    expect((call.init.headers as Record<string, string>)["Idempotency-Key"]).toBe("key-1");
    expect(JSON.parse(String(call.init.body))).toEqual({ channel: "contact", origin: "intranet_ficha" });
  });
  test("404 and 501 mean the marketplace is not available yet", () => {
    expect(isMarketplaceUnavailable(new ApiError(404, undefined, undefined))).toBe(true);
    expect(isMarketplaceUnavailable(new ApiError(501, undefined, undefined))).toBe(true);
    expect(isMarketplaceUnavailable(new ApiError(500, undefined, undefined))).toBe(false);
  });
});
