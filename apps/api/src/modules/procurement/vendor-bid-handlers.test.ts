// M43 public route quotas (spec §8): a denied IP or token quota answers 429 before any lookup, so a rejected request
// never reveals whether the token exists. Uses injected dependencies, no database.
import { describe, expect, test } from "bun:test";
import { handlePublicVendorBid, handleSubmitVendorBid, PUBLIC_VENDOR_LIMITS, type VendorPortalDeps } from "./handlers.ts";
import { InMemoryVendorBidRepository } from "./vendor-bid-repository.ts";

const now = new Date("2026-12-10T12:00:00Z");

/** A repository that fails the test if any lookup reaches it. */
function trippingRepo(): InMemoryVendorBidRepository {
  const repo = new InMemoryVendorBidRepository();
  repo.findInvitationByTokenHash = async () => {
    throw new Error("the repository must not be reached when a quota is denied");
  };
  return repo;
}

describe("public route quotas (per IP and per token)", () => {
  test("a denied IP quota answers 429 and never reaches the repository", async () => {
    const seen: string[] = [];
    const deps: VendorPortalDeps = {
      repo: trippingRepo(),
      now: () => now,
      consumeQuota: async (key) => {
        seen.push(key);
        return !key.startsWith("vendor-bid:ip:");
      },
    };
    const res = await handlePublicVendorBid(
      new Request("http://localhost/v1/public/vendor-bids/tok", { headers: { "x-real-ip": "203.0.113.7" } }),
      "tok",
      deps,
    );
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "rate_limited", message: "Demasiados intentos. Intenta de nuevo más tarde." });
    expect(seen[0]).toBe("vendor-bid:ip:203.0.113.7");
  });

  test("a denied token quota answers 429 and never reaches the repository", async () => {
    const deps: VendorPortalDeps = {
      repo: trippingRepo(),
      now: () => now,
      consumeQuota: async (key) => !key.startsWith("vendor-bid:token:"),
    };
    const res = await handleSubmitVendorBid(
      new Request("http://localhost/x", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": "idem-key-0001" },
        body: JSON.stringify({ amount_minor: 1, document_ref: "x" }),
      }),
      "tok",
      deps,
    );
    expect(res.status).toBe(429);
  });

  test("the token key stores a hash, never the clear token", async () => {
    const keys: string[] = [];
    const deps: VendorPortalDeps = {
      repo: new InMemoryVendorBidRepository(),
      now: () => now,
      consumeQuota: async (key) => {
        keys.push(key);
        return true;
      },
    };
    await handlePublicVendorBid(new Request("http://localhost/x"), "clear-token-value", deps);
    expect(keys.some((key) => key.includes("clear-token-value"))).toBe(false);
    expect(keys.find((key) => key.startsWith("vendor-bid:token:"))).toMatch(/^vendor-bid:token:[0-9a-f]{64}$/);
  });

  test("the configured limits are the provisional values of spec §8 and are positive", () => {
    expect(PUBLIC_VENDOR_LIMITS.ip.max).toBeGreaterThan(0);
    expect(PUBLIC_VENDOR_LIMITS.token.max).toBeGreaterThan(0);
    expect(PUBLIC_VENDOR_LIMITS.token.windowMs).toBeGreaterThan(0);
  });
});
