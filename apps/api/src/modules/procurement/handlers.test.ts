// M43 extranet: the old token-in-path shapes are not routes in any environment (B3). A link pasted into them gets the
// framework's 404, never the bid_not_found body a token lookup answers, so the path is never read as a token.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";

describe("old token-in-path shapes are not routes", () => {
  test.each([
    ["GET", "/v1/public/vendor-bids/demo-vendor-bid-token-a"],
    ["POST", "/v1/public/vendor-bids/demo-vendor-bid-token-a/submit"],
  ])("%s %s answers 404 and never the token's bid_not_found body", async (method, path) => {
    const res = await createApp().handle(
      new Request(`http://localhost${path}`, { method, headers: { "x-real-ip": "198.51.100.9" } }),
    );
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("bid_not_found");
  });
});

// M43 tenant routes (D-12, GET list, invitation issue): each answers 401 without a session, before any body or status is read.
describe("M43 tenant routes require a session", () => {
  const BID_ID = "11111111-1111-4111-8111-111111111111";
  test.each([
    ["POST", "/v1/vendor-invitations"],
    ["POST", `/v1/vendor-bids/${BID_ID}/opening`],
    ["POST", `/v1/vendor-bids/${BID_ID}/opening/countersign`],
    ["GET", "/v1/vendor-bids?status=opened"],
  ])("%s %s without credentials answers 401", async (method, path) => {
    const res = await createApp().handle(
      new Request(`http://localhost${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: method === "POST" ? "{}" : undefined,
      }),
    );
    expect(res.status).toBe(401);
  });
});
