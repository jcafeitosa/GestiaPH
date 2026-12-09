// M43 extranet: outside development/test the demo vendor-bid token is not served; it answers the same 404 as an unknown token.
import { describe, expect, test } from "bun:test";
import { probeProductionApp } from "../../../test/prod-child.ts";

describe("public vendor bid outside development", () => {
  test("the demo token answers the same 404 as an unknown token", async () => {
    const res = await probeProductionApp({
      demo: { path: "/v1/public/vendor-bids/demo-vendor-bid-token-a" },
      unknown: { path: "/v1/public/vendor-bids/no-such-token" },
    });
    expect(res.demo.status).toBe(404);
    expect(res.demo).toEqual(res.unknown);
  });
});
