import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createApp } from "../app.ts";
import { tenantErrors } from "../tenant/errors.ts";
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

  test("signature requests declare the closed gate 409 next to the open-gate 501", async () => {
    type Responses = Record<string, { content?: Record<string, { schema: { properties?: Record<string, { const?: string }> } }> }>;
    const spec = (await buildOpenApiSpec(createApp())) as { paths: Record<string, Record<string, { responses: Responses }>> };
    const responses = spec.paths["/v1/documents/assets/{id}/signature-requests"]?.post?.responses ?? {};
    expect(Object.keys(responses).sort()).toEqual(["401", "403", "409", "500", "501"]);
    // The closed gate answers what the handler sends (documents/handlers.ts -> tenantErrors.signatureGateClosed).
    expect(tenantErrors.signatureGateClosed.status).toBe(409);
    expect(responses["409"]?.content?.["application/json"]?.schema.properties?.error?.const).toBe(tenantErrors.signatureGateClosed.code);
  });
});
