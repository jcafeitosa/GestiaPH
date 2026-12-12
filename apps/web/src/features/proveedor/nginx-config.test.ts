// M43 edge rules (apps/web/nginx/templates/default.conf.template). Token-in-path shapes answer 404 and are not logged, and the
// invitation page's paths are not logged (the token-bearing query and path must not reach the access log).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const CONF = readFileSync(join(import.meta.dir, "../../../nginx/templates/default.conf.template"), "utf8");

/** The regex of the legacy-shape location, as nginx sees it (PCRE, quoted). */
function legacyPattern(): RegExp {
  const match = CONF.match(/location ~ "([^"]+)"\s*\{[^}]*return 404;/);
  if (!match?.[1]) throw new Error("no legacy vendor-bid location in nginx.conf");
  return new RegExp(match[1]);
}

describe("legacy token-in-path shapes", () => {
  test("a 404 location for /v1/public/vendor-bids/ that does not log the request", () => {
    expect(CONF).toMatch(/location ~ "\^\/v1\/public\/vendor-bids\/[^"]*"\s*\{\s*access_log off;\s*return 404;\s*\}/);
  });

  test("the legacy pattern matches the old shapes and nothing the API serves", () => {
    const legacy = legacyPattern();
    expect(legacy.test("/v1/public/vendor-bids/some-token")).toBe(true);
    expect(legacy.test("/v1/public/vendor-bids/some-token/submit")).toBe(true);
    expect(legacy.test("/v1/public/vendor-bids/lookup")).toBe(false);
    expect(legacy.test("/v1/public/vendor-bids/submit")).toBe(false);
    expect(legacy.test("/v1/vendor-bids")).toBe(false);
  });
});

describe("the invitation page is not logged", () => {
  test("the vendor portal location disables the access log, so no query or path reaches it", () => {
    expect(CONF).toMatch(/location \^~ \/proveedor\/\s*\{\s*access_log off;/);
  });
});
