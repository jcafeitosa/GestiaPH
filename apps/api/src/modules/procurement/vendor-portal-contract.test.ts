// M43 HTTP contract: each public vendor route's success response and request body match the schemas its catalog entry
// declares (apps/api/src/openapi/catalog.ts, packages/contracts/src/procurement.ts), and the status matches successStatus.
// Drives the real handlers with Request objects and an in-memory repository (no database). The tenant routes answer 401
// without a session in app-level tests (vendor-bid-handlers.test.ts).
import { describe, expect, test } from "bun:test";
import { ROUTE_CATALOG } from "../../openapi/catalog.ts";
import { handlePublicVendorBidLookup, handleSubmitVendorBid, type VendorPortalDeps } from "./handlers.ts";
import { testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";
import { InMemoryVendorBidRepository } from "./vendor-bid-repository.ts";
import { issueInvitation, type Actor } from "./vendor-bid-use-cases.ts";

const COPROPERTY = "11111111-1111-4111-8111-111111111111";
const now = new Date("2026-12-10T12:00:00Z");
const admin: Actor = { kind: "human", role: "admin_ph", userId: "user-admin-0001" };
const LOOKUP = "GET /v1/public/vendor-bids/lookup";
const SUBMIT = "POST /v1/public/vendor-bids/submit";
const M43_ROUTES = [
  LOOKUP,
  SUBMIT,
  "POST /v1/vendor-invitations",
  "POST /v1/vendor-bids/:id/opening",
  "POST /v1/vendor-bids/:id/opening/countersign",
  "GET /v1/vendor-bids",
];

function deps(repo: InMemoryVendorBidRepository): VendorPortalDeps {
  return { repo, consumeQuota: async () => true, now: () => now, keyring: () => testBidSealKeyring() };
}

async function issue(repo: InMemoryVendorBidRepository): Promise<string> {
  const result = await issueInvitation(repo, {
    actor: admin,
    copropertyId: COPROPERTY,
    scopeTitle: "Mantenimiento de ascensores",
    contactEmail: "contacto.proveedor@example.com",
    closesAt: new Date("2026-12-31T23:00:00Z"),
    now,
  });
  if (!result.ok) throw new Error(result.message);
  return result.value.token;
}

describe("M43 catalog entries declare what the routes read and answer", () => {
  test.each(M43_ROUTES)("%s has a response schema, and POST routes a body", (key) => {
    const meta = ROUTE_CATALOG[key];
    expect(meta).toBeDefined();
    expect(meta!.response).toBeDefined();
    if (key.startsWith("POST ")) expect(meta!.body ?? meta!.noBody).toBeTruthy();
  });

  test("the public routes document the X-Vendor-Token header; the submit route also the Idempotency-Key", () => {
    expect(ROUTE_CATALOG[LOOKUP]!.headers?.map((h) => h.name)).toEqual(["X-Vendor-Token"]);
    expect(ROUTE_CATALOG[SUBMIT]!.headers?.map((h) => h.name)).toEqual(["X-Vendor-Token", "Idempotency-Key"]);
  });

  test("the list route's query schema accepts the two statuses and rejects anything else", () => {
    const query = ROUTE_CATALOG["GET /v1/vendor-bids"]!.query!;
    expect(query.safeParse({}).success).toBe(true);
    expect(query.safeParse({ status: "opened" }).success).toBe(true);
    expect(query.safeParse({ status: "pending_opening" }).success).toBe(true);
    expect(query.safeParse({ status: "all" }).success).toBe(false);
  });
});

describe("public success responses match their catalog schemas (HTTP level)", () => {
  test("GET lookup answers 200 with the schema's fields", async () => {
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo);
    const res = await handlePublicVendorBidLookup(
      new Request("http://localhost/v1/public/vendor-bids/lookup", {
        headers: { "x-vendor-token": token, "x-real-ip": "203.0.113.7" },
      }),
      deps(repo),
    );
    expect(res.status).toBe(ROUTE_CATALOG[LOOKUP]!.successStatus ?? 200);
    const body = await res.json();
    expect(ROUTE_CATALOG[LOOKUP]!.response!.safeParse(body).success).toBe(true);
    expect(body).not.toHaveProperty("token");
  });

  test("POST submit answers 201 with the schema's fields and accepts the body the schema declares", async () => {
    const repo = new InMemoryVendorBidRepository();
    const token = await issue(repo);
    const body = { amount_minor: 1_500_000, document_ref: "COT-2026-014" };
    expect(ROUTE_CATALOG[SUBMIT]!.body!.safeParse(body).success).toBe(true);
    const res = await handleSubmitVendorBid(
      new Request("http://localhost/v1/public/vendor-bids/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": "idem-key-contract",
          "x-vendor-token": token,
          "x-real-ip": "203.0.113.7",
        },
        body: JSON.stringify(body),
      }),
      deps(repo),
    );
    expect(res.status).toBe(ROUTE_CATALOG[SUBMIT]!.successStatus ?? 200);
    const payload = await res.json();
    expect(ROUTE_CATALOG[SUBMIT]!.response!.safeParse(payload).success).toBe(true);
    expect(JSON.stringify(payload)).not.toContain(String(body.amount_minor));
  });
});
