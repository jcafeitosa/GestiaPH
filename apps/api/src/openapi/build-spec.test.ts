import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createApp } from "../app.ts";
import { ROUTE_CATALOG } from "./catalog.ts";
import { buildOpenApiSpec, isDocumented, serializeSpec, specHasRoute } from "./build-spec.ts";

const COMMITTED = resolve(import.meta.dir, "../../../../docs/api/openapi.json");

describe("OpenAPI spec", () => {
  test("building twice yields the same document", async () => {
    const first = serializeSpec(await buildOpenApiSpec(createApp()));
    const second = serializeSpec(await buildOpenApiSpec(createApp()));
    expect(second).toBe(first);
  });

  test("every documented catalog route is in spec.paths", async () => {
    const spec = await buildOpenApiSpec(createApp());
    for (const [key, meta] of Object.entries(ROUTE_CATALOG)) {
      if (!isDocumented(key, meta)) continue;
      expect(specHasRoute(spec, key)).toBe(true);
    }
  });

  test("the committed docs/api/openapi.json equals a fresh build", async () => {
    const fresh = serializeSpec(await buildOpenApiSpec(createApp()));
    expect(readFileSync(COMMITTED, "utf8")).toBe(fresh);
  });
});
