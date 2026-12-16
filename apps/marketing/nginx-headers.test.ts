import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// nginx: a location that declares its own add_header drops every add_header inherited from the server block.
// Each such location must therefore repeat the full security header set, with `always` so error responses keep it.
const SECURITY_HEADERS = [
  "X-Content-Type-Options",
  "X-Frame-Options",
  "Referrer-Policy",
  "Permissions-Policy",
  "Cross-Origin-Opener-Policy",
  "Strict-Transport-Security",
  "Content-Security-Policy",
];

const config = readFileSync(fileURLToPath(new URL("./nginx.conf", import.meta.url)), "utf8");
const locations = [...config.matchAll(/^ {2}location ([^\n]*?) \{\n([\s\S]*?)^ {2}\}/gm)]
  .map(([, selector, body]) => ({ selector, body }))
  .filter(({ body }) => body.includes("add_header"));

describe("apps/marketing nginx.conf security headers", () => {
  test("the config declares locations with their own headers", () => {
    expect(locations.length).toBeGreaterThan(0);
  });

  for (const { selector, body } of locations) {
    test(`location ${selector} repeats the full security header set with always`, () => {
      for (const header of SECURITY_HEADERS) {
        expect(body).toMatch(new RegExp(`add_header ${header} .*always;`));
      }
    });
  }
});
