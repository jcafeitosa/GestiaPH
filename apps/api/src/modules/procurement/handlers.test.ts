// M43 extranet: outside development/test the demo vendor-bid token is not served; it answers the same 404 as an unknown token.
// The public route reads the database (the token lookup), so the probe needs a reachable database: TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { probeProductionApp } from "../../../test/prod-child.ts";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)("public vendor bid outside development", () => {
  test("the demo token answers the same 404 as an unknown token", async () => {
    const res = await probeProductionApp(
      {
        demo: { path: "/v1/public/vendor-bids/demo-vendor-bid-token-a" },
        unknown: { path: "/v1/public/vendor-bids/no-such-token" },
      },
      { DATABASE_URL: testDatabaseUrl! },
    );
    expect(res.demo.status).toBe(404);
    expect(res.demo).toEqual(res.unknown);
  });
});
