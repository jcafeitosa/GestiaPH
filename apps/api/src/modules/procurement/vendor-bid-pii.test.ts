// G-VENDOR-PII regression: the public vendor-bid route must never expose tenant or bid data.
// Every answer (404, 410, 501) is checked for the absence of coproperty_id and bid fields.
import { describe, expect, test } from "bun:test";
import { handlePublicVendorBid } from "./handlers.ts";

const FORBIDDEN = ["coproperty_id", "management_company_id", "bid_id", "vendor_id", "amount", "closes_at"];

describe("G-VENDOR-PII: public vendor-bid response carries no tenant or bid data", () => {
  for (const token of ["demo-vendor-bid-token-a", "no-such-token"]) {
    test(`token "${token}" returns an error body without tenant or bid fields`, async () => {
      const res = handlePublicVendorBid(token);
      expect([404, 410, 501]).toContain(res.status);
      const text = await res.text();
      for (const key of FORBIDDEN) {
        expect(text).not.toContain(`"${key}"`);
      }
      const body = JSON.parse(text);
      expect(Object.keys(body).sort()).toEqual(["error", "message"]);
    });
  }
});
