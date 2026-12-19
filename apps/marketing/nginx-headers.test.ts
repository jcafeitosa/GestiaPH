import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// nginx: a location that declares its own add_header drops every add_header inherited from the server block.
// Each such location must therefore repeat the server's security headers with the same values and `always`,
// so error responses keep them.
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

// Maps each add_header name to its value text (quotes included), for lines that end in `always;`.
function headerValues(source: string) {
  return new Map(
    [...source.matchAll(/^ *add_header ([\w-]+) (.+) always;$/gm)].map(([, name, value]): [string, string] => [
      name,
      value,
    ]),
  );
}

const [serverBlock] = config.split(/^  location /m);
const serverHeaders = headerValues(serverBlock);
const locations = [...config.matchAll(/^ {2}location ([^\n]*?) \{\n([\s\S]*?)^ {2}\}/gm)]
  .map(([, selector, body]) => ({ selector, body }))
  .filter(({ body }) => body.includes("add_header"));

describe("apps/marketing nginx.conf security headers", () => {
  test("the server block declares every security header", () => {
    for (const header of SECURITY_HEADERS) expect(serverHeaders.get(header)).toBeDefined();
  });

  test("the config declares locations with their own headers", () => {
    expect(locations.length).toBeGreaterThan(0);
  });

  for (const { selector, body } of locations) {
    test(`location ${selector} repeats the server security headers with the same values`, () => {
      const own = headerValues(body);
      for (const header of SECURITY_HEADERS) {
        expect(serverHeaders.get(header)).toBeDefined();
        expect(own.get(header)).toBe(serverHeaders.get(header));
      }
    });
  }
});

// Scanners and attackers read the nginx version from the Server header. The server block must hide it.
describe("apps/marketing nginx.conf version disclosure", () => {
  test("the server block turns off server_tokens", () => {
    expect(serverBlock).toMatch(/^  server_tokens off;$/m);
  });
});
