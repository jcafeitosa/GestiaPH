// M43 admin offers page (QA finding F-01, #555): the opened list is server state read from
// GET /v1/vendor-bids?status=opened, not an in-memory list that a reload empties. The page needs a React
// runtime and a query client, so this scans the source instead of rendering it: the regression was exactly
// a missing query, and the client request itself is covered in vendor-opening-client.test.ts.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(join(import.meta.dir, "AdminOfertasPage.tsx"), "utf8");

describe("admin offers page reads the opened bids from the API", () => {
  test("uses the opened-bids query instead of a useState list filled only by countersign", () => {
    expect(source).toContain("fetchOpenedVendorBidOpenings");
    expect(source).toContain("queryKey: OPENED_KEY");
    expect(source).not.toMatch(/useState<VendorBidOpening\[\]>/);
  });

  test("a countersign invalidates both the pending and the opened queries", () => {
    expect(source).toContain("invalidateQueries({ queryKey: PENDING_KEY })");
    expect(source).toContain("invalidateQueries({ queryKey: OPENED_KEY })");
  });
});
