// G-VENDOR-PII regression: the public vendor-bid lookup must never expose tenant or bid data.
// Ported from the M32-era stub route (GET /v1/public/vendor-bids/:token) to the M43 lookup (X-Vendor-Token header).
// Every answer (404 unknown link, 410 closed window, 200 usable link) is checked for the absence of tenant and bid
// fields. closes_at and scope_title are the only fields a vendor may read, so they are the only ones a 200 carries.
import { describe, expect, test } from "bun:test";
import { handlePublicVendorBidLookup, type VendorPortalDeps } from "./handlers.ts";
import { testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";
import { InMemoryVendorBidRepository } from "./vendor-bid-repository.ts";
import { issueInvitation, type Actor } from "./vendor-bid-use-cases.ts";

const FORBIDDEN = ["coproperty_id", "copropertyId", "management_company_id", "bid_id", "vendor_id", "amount", "amount_minor"];
const COPROPERTY = "11111111-1111-4111-8111-111111111111";
const admin: Actor = { kind: "human", role: "admin_ph", userId: "user-admin-0001" };

function deps(repo: InMemoryVendorBidRepository, now: Date): VendorPortalDeps {
  return { repo, consumeQuota: async () => true, now: () => now, keyring: () => testBidSealKeyring() };
}

function lookup(token: string): Request {
  return new Request("http://localhost/v1/public/vendor-bids/lookup", {
    headers: { "x-vendor-token": token, "x-real-ip": "203.0.113.9" },
  });
}

async function issue(repo: InMemoryVendorBidRepository, closesAt: Date, now: Date): Promise<string> {
  const result = await issueInvitation(repo, {
    actor: admin,
    copropertyId: COPROPERTY,
    scopeTitle: "Mantenimiento de ascensores",
    contactEmail: "contacto.proveedor@example.com",
    closesAt,
    now,
  });
  if (!result.ok) throw new Error(result.message);
  return result.value.token;
}

function assertNoTenantFields(text: string) {
  for (const key of FORBIDDEN) expect(text).not.toContain(`"${key}"`);
}

describe("G-VENDOR-PII: public vendor-bid lookup carries no tenant or bid data", () => {
  test("an unknown token answers 404 with only error and message", async () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const res = await handlePublicVendorBidLookup(lookup("no-such-token-value"), deps(new InMemoryVendorBidRepository(), now));
    expect(res.status).toBe(404);
    const text = await res.text();
    assertNoTenantFields(text);
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(["error", "message"]);
  });

  test("a closed window answers 410 with only error and message", async () => {
    const issued = new Date("2026-12-10T12:00:00Z");
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo, new Date("2026-12-11T00:00:00Z"), issued);
    const res = await handlePublicVendorBidLookup(lookup(token), deps(repo, new Date("2026-12-12T12:00:00Z")));
    expect(res.status).toBe(410);
    const text = await res.text();
    assertNoTenantFields(text);
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(["error", "message"]);
  });

  test("a usable link answers 200 with only scope_title and closes_at", async () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo, new Date("2026-12-31T23:00:00Z"), now);
    const res = await handlePublicVendorBidLookup(lookup(token), deps(repo, now));
    expect(res.status).toBe(200);
    const text = await res.text();
    assertNoTenantFields(text);
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(["closes_at", "scope_title"]);
  });
});
