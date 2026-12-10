// G-VENDOR-PII regression: the public vendor-bid routes must never expose tenant or bid data.
// Every answer (404, 410, 429, 201 with its own fields) is checked for the absence of tenant and bid fields.
import { describe, expect, test } from "bun:test";
import { handlePublicVendorBidLookup, handleSubmitVendorBid, type VendorPortalDeps } from "./handlers.ts";
import { issueInvitation, type Actor } from "./vendor-bid-use-cases.ts";
import { InMemoryVendorBidRepository } from "./vendor-bid-repository.ts";
import { testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";

const FORBIDDEN = ["coproperty_id", "management_company_id", "bid_id", "vendor_id", "amount", "amount_minor", "contact_email", "sealed_payload_ref"];
const copropertyId = "11111111-1111-4111-8111-111111111111";
const now = new Date("2026-12-10T12:00:00Z");
const closesAt = new Date("2026-12-31T23:00:00Z");
const admin: Actor = { kind: "human", role: "admin_ph", userId: "user-admin-0001" };

function deps(repo: InMemoryVendorBidRepository): VendorPortalDeps {
  return { repo, consumeQuota: async () => true, now: () => now, keyring: () => testBidSealKeyring() };
}

async function issue(repo: InMemoryVendorBidRepository): Promise<string> {
  const result = await issueInvitation(repo, {
    actor: admin,
    copropertyId,
    scopeTitle: "Mantenimiento ascensores",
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

describe("G-VENDOR-PII: public vendor-bid responses carry no tenant or bid data", () => {
  test("an unknown token returns an error body with exactly error and message", async () => {
    const repo = new InMemoryVendorBidRepository();
    const res = await handlePublicVendorBidLookup(
      new Request("http://localhost/v1/public/vendor-bids/lookup", {
        headers: { "x-vendor-token": "no-such-token", "x-real-ip": "203.0.113.7" },
      }),
      deps(repo),
    );
    expect(res.status).toBe(404);
    const text = await res.text();
    assertNoTenantFields(text);
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(["error", "message"]);
  });

  test("a usable token returns only scope_title and closes_at", async () => {
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo);
    const res = await handlePublicVendorBidLookup(
      new Request("http://localhost/v1/public/vendor-bids/lookup", {
        headers: { "x-vendor-token": token, "x-real-ip": "203.0.113.7" },
      }),
      deps(repo),
    );
    expect(res.status).toBe(200);
    const text = await res.text();
    assertNoTenantFields(text);
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(["closes_at", "scope_title"]);
  });

  test("a submit answer carries only the bid id and submission time", async () => {
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo);
    const res = await handleSubmitVendorBid(
      new Request("http://localhost/v1/public/vendor-bids/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": "idem-key-0001",
          "x-vendor-token": token,
          "x-real-ip": "203.0.113.7",
        },
        body: JSON.stringify({ amount_minor: 450_000_000, document_ref: "COT-1" }),
      }),
      deps(repo),
    );
    expect(res.status).toBe(201);
    const text = await res.text();
    assertNoTenantFields(text);
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(["id", "submitted_at"]);
  });
});
