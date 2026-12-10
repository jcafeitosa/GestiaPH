// M43 extranet: in production the old token-in-path shapes answer the same 404 as an unknown link, so a link pasted into
// them reveals nothing (B3). Probed in a child process with production env (test/prod-child.ts).
import { describe, expect, test } from "bun:test";
import { probeProductionApp } from "../../../test/prod-child.ts";

describe("old token-in-path shapes outside development", () => {
  test("GET and POST on the old path shapes answer the same 404 as an unknown token", async () => {
    const res = await probeProductionApp(
      {
        getLegacy: { path: "/v1/public/vendor-bids/demo-vendor-bid-token-a" },
        getUnknown: { path: "/v1/public/vendor-bids/no-such-token" },
        postLegacy: { method: "POST", path: "/v1/public/vendor-bids/demo-vendor-bid-token-a/submit" },
        postUnknown: { method: "POST", path: "/v1/public/vendor-bids/no-such-token/submit" },
      },
      { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://unused@127.0.0.1:1/unused" },
    );
    expect(res.getLegacy.status).toBe(404);
    expect(res.getLegacy).toEqual(res.getUnknown);
    expect(res.postLegacy).toEqual(res.postUnknown);
    expect(res.postLegacy.status).toBe(404);
  });
});
