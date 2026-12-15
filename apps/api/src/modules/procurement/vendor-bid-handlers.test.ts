// M43 public route admission (spec §8, B2, B3): the IP quota is charged for every request, a token quota only for a link
// that exists, and a denied token quota answers the same 404 as an unknown link. The token travels in X-Vendor-Token.
// Uses injected dependencies, no database.
import { testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";
import { describe, expect, test } from "bun:test";
import {
  actorKindOf,
  handlePublicVendorBidLookup,
  handleSubmitVendorBid,
  ipQuotaKey,
  PUBLIC_VENDOR_LIMITS,
  type VendorPortalDeps,
} from "./handlers.ts";
import { PUBLIC_QUOTA_RETENTION_MS } from "../../security/public-rate-limit.ts";
import { issueInvitation, type Actor } from "./vendor-bid-use-cases.ts";
import { InMemoryVendorBidRepository } from "./vendor-bid-repository.ts";

const now = new Date("2026-12-10T12:00:00Z");
const copropertyId = "11111111-1111-4111-8111-111111111111";
const admin: Actor = { kind: "human", role: "admin_ph", userId: "user-admin-0001" };

/** A repository that fails the test if a lookup reaches it. */
function trippingRepo(): InMemoryVendorBidRepository {
  const repo = new InMemoryVendorBidRepository();
  repo.findInvitationByTokenHash = async () => {
    throw new Error("the repository must not be reached when a quota is denied");
  };
  return repo;
}

function depsWith(repo: VendorPortalDeps["repo"], quota: (key: string) => boolean, keys: string[] = []): VendorPortalDeps {
  return {
    repo,
    now: () => now,
    keyring: () => testBidSealKeyring(),
    consumeQuota: async (key) => {
      keys.push(key);
      return quota(key);
    },
  };
}

function lookup(token: string | null, ip: string | null = "203.0.113.7"): Request {
  const headers: Record<string, string> = {};
  if (token !== null) headers["x-vendor-token"] = token;
  if (ip !== null) headers["x-real-ip"] = ip;
  return new Request("http://localhost/v1/public/vendor-bids/lookup", { headers });
}

async function issue(repo: InMemoryVendorBidRepository): Promise<string> {
  const result = await issueInvitation(repo, {
    actor: admin,
    copropertyId,
    scopeTitle: "Mantenimiento ascensores",
    contactEmail: "contacto.proveedor@example.com",
    closesAt: new Date("2026-12-31T23:00:00Z"),
    now,
  });
  if (!result.ok) throw new Error(result.message);
  return result.value.token;
}

describe("public route admission: IP quota first, token quota only for a real link (B2)", () => {
  test("a denied IP quota answers 429 and never reaches the repository", async () => {
    const keys: string[] = [];
    const deps = depsWith(trippingRepo(), (key) => !key.startsWith("vendor-bid:ip:"), keys);
    const res = await handlePublicVendorBidLookup(lookup("tok"), deps);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "rate_limited", message: "Demasiados intentos. Intenta de nuevo más tarde." });
    expect(keys).toEqual([ipQuotaKey("203.0.113.7")]);
  });

  test("an unknown token is charged to the IP bucket only: no token quota row is ever created for it", async () => {
    const repo = new InMemoryVendorBidRepository();
    const keys: string[] = [];
    const res = await handlePublicVendorBidLookup(lookup("no-such-token-value"), depsWith(repo, () => true, keys));
    expect(res.status).toBe(404);
    expect(keys).toEqual([ipQuotaKey("203.0.113.7")]);
    expect(keys.some((key) => key.startsWith("vendor-bid:token:"))).toBe(false);
  });

  test("a known token is charged to its own quota, keyed by the hash, never by the clear token", async () => {
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo);
    const keys: string[] = [];
    const res = await handlePublicVendorBidLookup(lookup(token), depsWith(repo, () => true, keys));
    expect(res.status).toBe(200);
    expect(keys.find((key) => key.startsWith("vendor-bid:token:"))).toMatch(/^vendor-bid:token:[0-9a-f]{64}$/);
    expect(keys.some((key) => key.includes(token))).toBe(false);
  });

  test("a denied token quota on a real link answers the same 404 as an unknown link (no existence oracle)", async () => {
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo);
    const denied = depsWith(repo, (key) => !key.startsWith("vendor-bid:token:"));
    const known = await handlePublicVendorBidLookup(lookup(token), denied);
    const unknown = await handlePublicVendorBidLookup(lookup("no-such-token-value"), depsWith(repo, () => true));
    expect(known.status).toBe(404);
    expect(await known.text()).toBe(await unknown.text());
  });

  test("a denied token quota on submit also answers 404 before any write", async () => {
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo);
    const res = await handleSubmitVendorBid(
      new Request("http://localhost/v1/public/vendor-bids/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": "idem-key-0001",
          "x-real-ip": "203.0.113.7",
          "x-vendor-token": token,
        },
        body: JSON.stringify({ amount_minor: 1, document_ref: "x" }),
      }),
      depsWith(repo, (key) => !key.startsWith("vendor-bid:token:")),
    );
    expect(res.status).toBe(404);
    expect(repo.bids.size).toBe(0);
  });

  test("a request without a client IP fails closed with 400 and charges nothing", async () => {
    const keys: string[] = [];
    const res = await handlePublicVendorBidLookup(lookup("tok", null), depsWith(trippingRepo(), () => true, keys));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "client_ip_required" });
    expect(keys).toEqual([]);
  });

  test("the token is read from the X-Vendor-Token header; a token in the path alone is not a credential", async () => {
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo);
    const pathOnly = new Request(`http://localhost/v1/public/vendor-bids/lookup?token=${token}`, {
      headers: { "x-real-ip": "203.0.113.7" },
    });
    expect((await handlePublicVendorBidLookup(pathOnly, depsWith(repo, () => true))).status).toBe(404);
    expect((await handlePublicVendorBidLookup(lookup(token), depsWith(repo, () => true))).status).toBe(200);
  });

  test("the configured windows fit inside the purge retention, so a purge never ends a live window", () => {
    expect(PUBLIC_VENDOR_LIMITS.ip.windowMs).toBeLessThanOrEqual(PUBLIC_QUOTA_RETENTION_MS);
    expect(PUBLIC_VENDOR_LIMITS.token.windowMs).toBeLessThanOrEqual(PUBLIC_QUOTA_RETENTION_MS);
    expect(PUBLIC_VENDOR_LIMITS.ip.max).toBeGreaterThan(0);
    expect(PUBLIC_VENDOR_LIMITS.token.max).toBeGreaterThan(0);
  });
});

describe("the rate-limit key never holds the client IP (spec §8)", () => {
  test("the IP bucket key is the SHA-256 of the address, stable per client and free of the address", () => {
    const key = ipQuotaKey("203.0.113.7");
    expect(key).toMatch(/^vendor-bid:ip:[0-9a-f]{64}$/);
    expect(key).not.toContain("203.0.113.7");
    expect(ipQuotaKey("203.0.113.7")).toBe(key);
    expect(ipQuotaKey("203.0.113.8")).not.toBe(key);
  });

  test("a lookup charges the hashed key, not the address", async () => {
    const keys: string[] = [];
    await handlePublicVendorBidLookup(lookup("no-such-token-value"), depsWith(new InMemoryVendorBidRepository(), () => true, keys));
    expect(keys).toEqual([ipQuotaKey("203.0.113.7")]);
    expect(keys.join("|")).not.toContain("203.0.113.7");
  });
});

describe("S5 actor kind comes from the principal", () => {
  test("only an explicit human principal is a human actor; anything else fails closed as an agent", () => {
    expect(actorKindOf({ principalKind: "human" })).toBe("human");
    expect(actorKindOf({ principalKind: "agent" })).toBe("agent");
    expect(actorKindOf({})).toBe("agent");
  });
});

/** A quota that counts per key and admits up to limit.max charges of each key (the real window is not needed here). */
function countingQuota(keys: string[]): VendorPortalDeps["consumeQuota"] {
  const counts = new Map<string, number>();
  return async (key, limit) => {
    keys.push(key);
    const used = (counts.get(key) ?? 0) + 1;
    counts.set(key, used);
    return used <= limit.max;
  };
}

function submitRequest(token: string | null, ip = "203.0.113.7"): Request {
  const headers: Record<string, string> = { "content-type": "application/json", "idempotency-key": "idem-key-0001", "x-real-ip": ip };
  if (token !== null) headers["x-vendor-token"] = token;
  return new Request("http://localhost/v1/public/vendor-bids/submit", {
    method: "POST",
    headers,
    body: JSON.stringify({ amount_minor: 450_000_000, document_ref: "COT-QUOTA-01" }),
  });
}

describe("POST submit goes through the same admission as lookup (spec §8, CISO P3)", () => {
  test("more submits with the same link than its token quota: the first is accepted, the next are 409, and the one past the quota is 404 before any write", async () => {
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo);
    const keys: string[] = [];
    const deps = depsWith(repo, () => true, keys);
    deps.consumeQuota = countingQuota(keys);

    const statuses: number[] = [];
    for (let i = 0; i < PUBLIC_VENDOR_LIMITS.token.max + 1; i++) {
      statuses.push((await handleSubmitVendorBid(submitRequest(token), deps)).status);
    }
    // Within the quota: one 201 and then the link is used (409). The request past the quota never reaches the use case.
    expect(statuses[0]).toBe(201);
    expect(statuses.slice(1, PUBLIC_VENDOR_LIMITS.token.max)).toEqual(Array(PUBLIC_VENDOR_LIMITS.token.max - 1).fill(409));
    expect(statuses[PUBLIC_VENDOR_LIMITS.token.max]).toBe(404);
    expect(repo.bids.size).toBe(1);
    // The token bucket was charged once per submit that reached it, keyed by the hash.
    const tokenKeys = keys.filter((key) => key.startsWith("vendor-bid:token:"));
    expect(tokenKeys).toHaveLength(PUBLIC_VENDOR_LIMITS.token.max + 1);
  });

  test("unknown tokens on submit are charged to the IP bucket only, answer 404, and create no quota row", async () => {
    const repo = new InMemoryVendorBidRepository();
    const keys: string[] = [];
    const deps = depsWith(repo, () => true, keys);
    deps.consumeQuota = countingQuota(keys);
    for (let i = 0; i < 5; i++) {
      const res = await handleSubmitVendorBid(submitRequest(`no-such-token-${i}`), deps);
      expect(res.status).toBe(404);
    }
    expect(keys).toEqual(Array(5).fill(ipQuotaKey("203.0.113.7")));
    expect(repo.bids.size).toBe(0);
  });

  test("a denied IP quota on submit answers 429 before any token lookup", async () => {
    const repo = trippingRepo();
    const keys: string[] = [];
    const res = await handleSubmitVendorBid(submitRequest("any-token"), depsWith(repo, (key) => !key.startsWith("vendor-bid:ip:"), keys));
    expect(res.status).toBe(429);
    expect(keys).toEqual([ipQuotaKey("203.0.113.7")]);
  });
});
