import { z } from "zod";
import { ROUTE_CATALOG } from "./catalog.ts";
import { PATH_PARAMETER_DESCRIPTIONS, QUERY_PARAMETER_DESCRIPTIONS, TAG_DESCRIPTIONS } from "./descriptions.ts";
import type { RouteAccess, RouteHeader, RouteMeta } from "./types.ts";

// Builds the committed OpenAPI 3.1 document. The output depends only on the route catalog and the routes the app
// registers, never on the environment: callers run it under the test preload (see cli.ts).

export const OPENAPI_VERSION = "3.1.0";
// Fixed on purpose: a release bump must not change the committed spec.
export const SPEC_INFO = {
  title: "GestiaPH API",
  version: "1.0.0",
  description: "HTTP API for GestiaPH coproperty management, platform operations, and integrations.",
  license: {
    name: "MIT",
    url: "https://github.com/gestiaph/gestiaph/blob/main/LICENSE",
  },
} as const;

/** Anything with Elysia's handle(): the app under test or the generator's app. */
export interface SpecSource {
  handle(request: Request): Response | Promise<Response>;
}

type JsonObject = Record<string, unknown>;

const HTTP_METHODS = new Set(["get", "post", "put", "patch", "delete", "head", "options", "trace"]);

const SECURITY_BY_ACCESS: Record<RouteAccess, JsonObject[]> = {
  tenant: [{ sessionCookie: [] }, { coproperty: [] }],
  platform: [{ sessionCookie: [] }],
  session: [{ sessionCookie: [] }],
  public: [],
  delegated: [],
  secret: [{ sharedSecret: [] }],
  agent: [{ agentToken: [] }],
};

const SECURITY_SCHEMES: JsonObject = {
  sessionCookie: {
    type: "apiKey",
    in: "cookie",
    name: "gestiaph.session_token",
    description: "Better Auth session cookie (cookiePrefix gestiaph).",
  },
  coproperty: {
    type: "apiKey",
    in: "header",
    name: "X-Coproperty-Id",
    description: "Active coproperty. Tenant routes are always scoped to it.",
  },
  agentToken: {
    type: "apiKey",
    in: "header",
    name: "X-Agent-Token",
    description: "Signed agent token (M42): carries agent_id, mandate_id and coproperty_id. Short-lived; minted internally.",
  },
  sharedSecret: {
    type: "http",
    scheme: "bearer",
    description:
      "Machine-to-machine credential, per route: RADIUS sends the per-NAS API key as a Bearer token plus the X-Radius-Nas header; the Wompi routes are authenticated by the provider's signature.",
  },
};

const ERROR_SCHEMA: JsonObject = {
  type: "object",
  required: ["error"],
  properties: {
    error: {
      type: "string",
      pattern: "^[a-z][a-z0-9_]*$",
      description: "Stable snake_case machine code, e.g. forbidden_role.",
    },
    message: { type: "string", description: "Human-readable message (Spanish, Colombia)." },
    request_id: {
      type: "string",
      description: "Present on 500 responses: the same id as the X-Request-Id header and the server log line, to quote to support.",
    },
  },
};

const REQUEST_ID_HEADER: JsonObject = {
  description: "Correlation id of this request: echoes a safe client X-Request-Id, otherwise generated. Also in the server logs.",
  schema: { type: "string" },
};

const ERROR_REF: JsonObject = { $ref: "#/components/schemas/Error" };

const ERROR_DESCRIPTIONS: Record<string, string> = {
  "400": "Malformed request",
  "401": "Not authenticated",
  "403": "Forbidden: missing role, or coproperty mismatch",
  "422": "Validation failed",
  "500": "Internal error",
};

/** Sorts object keys recursively so that JSON output is byte-stable. Array order is kept. */
export function sortKeys<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => sortKeys(item)) as T;
  if (value !== null && typeof value === "object") {
    const source = value as JsonObject;
    const out: JsonObject = {};
    for (const key of Object.keys(source).sort()) out[key] = sortKeys(source[key]);
    return out as T;
  }
  return value;
}

/** The committed file format: sorted keys, two-space indent, trailing newline. */
export function serializeSpec(spec: unknown): string {
  return `${JSON.stringify(sortKeys(spec), null, 2)}\n`;
}

/** Elysia spells path params as {id}; the catalog spells them as :id ("METHOD /path/:param"). */
export function toCatalogKey(method: string, path: string): string {
  return `${method.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ":$1")}`;
}

/** OpenAPI path templating is {param}; the catalog spells the same params as :param. */
export function toOpenApiPath(path: string): string {
  return path.replace(/:(\w+)/g, "{$1}");
}

export function splitKey(key: string): { method: string; path: string } {
  const at = key.indexOf(" ");
  return { method: key.slice(0, at), path: key.slice(at + 1) };
}

/**
 * Whether a catalog entry belongs in the spec. Devonly routes are never published. OPTIONS entries are CORS
 * preflight, which Elysia's plugin also leaves out. The /openapi routes are the spec's own UI and JSON.
 */
export function isDocumented(key: string, meta: RouteMeta): boolean {
  const { method, path } = splitKey(key);
  return meta.devOnly !== true && method !== "OPTIONS" && !path.startsWith("/openapi");
}

/** Whether a parsed spec has the catalog entry. "ALL /path" (Better Auth catch-all) counts when any method exists. */
export function specHasRoute(spec: { paths?: Record<string, Record<string, unknown>> }, key: string): boolean {
  const { method, path } = splitKey(key);
  const ops = spec.paths?.[toOpenApiPath(path)];
  if (ops === undefined) return false;
  return method === "ALL" ? Object.keys(ops).length > 0 : ops[method.toLowerCase()] !== undefined;
}

/** Operation keys ("METHOD /path/:param") of a parsed spec, in catalog spelling. */
export function operationKeys(spec: { paths?: Record<string, Record<string, unknown>> }): Set<string> {
  const keys = new Set<string>();
  for (const [path, ops] of Object.entries(spec.paths ?? {})) {
    for (const method of Object.keys(ops)) {
      if (HTTP_METHODS.has(method)) keys.add(toCatalogKey(method, path));
    }
  }
  return keys;
}

/** zod v4 to JSON Schema for OpenAPI 3.1 (draft 2020-12). The $schema marker is dropped from embedded schemas. */
function toSchema(schema: z.ZodType, io: "input" | "output"): JsonObject {
  const json = z.toJSONSchema(schema, { target: "draft-2020-12", io }) as JsonObject;
  delete json.$schema;
  return json;
}

function queryParameters(schema: z.ZodType, routeKey: string): JsonObject[] {
  const json = toSchema(schema, "input");
  const properties = (json.properties ?? {}) as Record<string, JsonObject>;
  const required = new Set((json.required ?? []) as string[]);
  return Object.keys(properties)
    .sort()
    .map((name) => {
      const { description: schemaDescription, ...schema } = properties[name] ?? {};
      const description = typeof schemaDescription === "string"
        ? schemaDescription
        : (QUERY_PARAMETER_DESCRIPTIONS[routeKey]?.[name] ?? SHARED_QUERY_PARAMETER_DESCRIPTIONS[name]);
      return {
        name,
        in: "query",
        required: required.has(name),
        ...(typeof description === "string" ? { description } : {}),
        schema,
      };
    });
}

function headerParameters(headers: readonly RouteHeader[]): JsonObject[] {
  return headers.map((header) => ({
    name: header.name,
    in: "header",
    required: header.required,
    description: header.description,
    schema: { type: "string" },
  }));
}

function pathParamsFromPath(path: string): JsonObject[] {
  return path
    .split("/")
    .filter((segment) => segment.startsWith(":"))
    .map((segment) => ({ name: segment.slice(1), in: "path", required: true, schema: { type: "string" } }));
}

/** Routes without an explicit path description: named ids get their meaning, a bare `id` names the resource it identifies. */
const NAMED_PATH_PARAMETERS: Record<string, string> = {
  coproperty_id: "Coproperty (tenant) identifier, UUID.",
  emisorId: "Fiscal issuer (emisor) identifier.",
  itemId: "Emission queue item identifier.",
  vendor_id: "Vendor identifier.",
  link_id: "Drive link identifier.",
  unitId: "Unit identifier.",
  channel: "Channel name.",
};

function pathParameterFallback(name: string, previousSegment: string | undefined): string | undefined {
  const named = NAMED_PATH_PARAMETERS[name];
  if (named !== undefined) return named;
  if (name === "id" && previousSegment !== undefined && !previousSegment.startsWith(":")) {
    return `Identifier of the ${previousSegment} record targeted by this route.`;
  }
  return undefined;
}

/** Query names shared by many list routes; a route-specific description in QUERY_PARAMETER_DESCRIPTIONS still wins. */
const SHARED_QUERY_PARAMETER_DESCRIPTIONS: Readonly<Record<string, string>> = {
  limit: "Maximum number of items to return.",
  offset: "Number of items to skip before the page.",
  cursor: "Opaque pagination cursor from the previous page's next_cursor.",
  status: "Filter by record status.",
  state: "Filter by record state.",
  category: "Filter by category.",
  period: "Reporting period, for example 2026-12.",
  subject_id: "Identifier of the subject the record refers to.",
  subject_type: "Type of the subject the record refers to.",
  policy_id: "Identifier of the insurance policy.",
  invoice_id: "Identifier of the invoice.",
};

function describePathParameters(path: string, parameters: JsonObject[]): JsonObject[] {
  if (parameters.length === 0) return parameters;
  const segments = path.split("/");
  return parameters.map((parameter) => {
    if (typeof parameter.description === "string") return parameter;
    const index = segments.indexOf(`:${parameter.name}`);
    const description = index === -1 ? undefined : PATH_PARAMETER_DESCRIPTIONS[segments.slice(0, index + 1).join("/")];
    if (description !== undefined) return { ...parameter, description };
    const fallback = index === -1 ? undefined : pathParameterFallback(String(parameter.name), segments[index - 1]);
    return fallback === undefined ? parameter : { ...parameter, description: fallback };
  });
}

/** Used only for catalog routes the Elysia plugin does not list (it skips every path that contains a dot). */
function fallbackOperationId(method: string, path: string): string {
  const words = path.split(/[/:{}*.\-_]+/).filter((word) => word.length > 0);
  return method.toLowerCase() + words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("");
}

function errorResponse(status: string): JsonObject {
  const description = ERROR_DESCRIPTIONS[status] ?? "Error";
  return {
    description,
    headers: { "X-Request-Id": REQUEST_ID_HEADER },
    content: { "application/json": { schema: ERROR_REF } },
  };
}

function buildOperation(meta: RouteMeta, operationId: string, pathParams: JsonObject[], routeKey: string): JsonObject {
  const isOpen = meta.access === "public" || meta.access === "delegated";
  const successStatus = String(meta.successStatus ?? 200);

  const isNoContent = meta.successStatus === 204;
  const successResponse: JsonObject = isNoContent
    ? { description: "Success" }
    : meta.response
      ? { description: "Success", content: { [meta.responseContentType ?? "application/json"]: { schema: toSchema(meta.response, "output") } } }
      : meta.responseContentType
        ? { description: "Success", content: { [meta.responseContentType]: { schema: { type: "string", format: "binary" } } } }
        : { description: "Success" };
  const responses: JsonObject = { [successStatus]: successResponse };
  if (!isOpen) {
    responses["401"] = errorResponse("401");
    responses["403"] = errorResponse("403");
  }
  if (meta.body || meta.query) {
    for (const status of meta.validationErrors ?? ["400", "422"]) {
      responses[status] = errorResponse(status);
    }
  }
  responses["500"] = errorResponse("500");
  // Every response carries X-Request-Id at runtime (set in onRequest), so route-specific 4xx and 5xx responses document it too.
  for (const [status, response] of Object.entries(responses)) {
    if (Number(status) < 400 || typeof response !== "object" || response === null) continue;
    const documented = response as JsonObject;
    documented.headers = { "X-Request-Id": REQUEST_ID_HEADER, ...((documented.headers as JsonObject | undefined) ?? {}) };
  }

  const parameters = [
    ...pathParams,
    ...(meta.query ? queryParameters(meta.query, routeKey) : []),
    ...headerParameters(meta.headers ?? []),
  ];
  const operation: JsonObject = {
    operationId,
    summary: meta.summary,
    tags: [meta.tag],
    security: SECURITY_BY_ACCESS[meta.access],
    responses,
    "x-access": meta.access,
    "x-roles": [...(meta.roles ?? [])],
  };
  if (parameters.length > 0) operation.parameters = parameters;
  if (meta.body) {
    operation.requestBody = {
      required: true,
      content: { [meta.bodyContentType ?? "application/json"]: { schema: toSchema(meta.body, "input") } },
    };
  }
  if (meta.access === "tenant") operation["x-tenant-scoped"] = true;
  return operation;
}

interface BaseOperation {
  operationId?: string;
  parameters?: JsonObject[];
}

/** Operations the Elysia plugin registers, keyed by catalog key. Skips the plugin's own /openapi routes. */
async function baseOperations(app: SpecSource): Promise<Map<string, BaseOperation>> {
  const response = await app.handle(new Request("http://localhost/openapi/json"));
  if (!response.ok) throw new Error(`OpenAPI base spec unavailable: HTTP ${response.status}`);
  const spec = (await response.json()) as { paths?: Record<string, Record<string, BaseOperation>> };
  const operations = new Map<string, BaseOperation>();
  for (const [path, ops] of Object.entries(spec.paths ?? {})) {
    if (path === "/openapi" || path.startsWith("/openapi/")) continue;
    for (const [method, operation] of Object.entries(ops)) {
      if (HTTP_METHODS.has(method)) operations.set(toCatalogKey(method, path), operation);
    }
  }
  return operations;
}

/**
 * Builds the OpenAPI 3.1 document: the Elysia base (paths, path params, operationIds) overlaid with ROUTE_CATALOG.
 * Throws when the app registers a route the catalog does not describe, so a new route cannot ship undocumented.
 */
export async function buildOpenApiSpec(app: SpecSource): Promise<JsonObject> {
  const base = await baseOperations(app);
  for (const key of base.keys()) {
    const { path } = splitKey(key);
    if (ROUTE_CATALOG[key] === undefined && ROUTE_CATALOG[`ALL ${path}`] === undefined) {
      throw new Error(`Route not in ROUTE_CATALOG (add it to apps/api/src/openapi/catalog.ts): ${key}`);
    }
  }

  const paths: Record<string, JsonObject> = {};
  const tags = new Set<string>();
  for (const key of Object.keys(ROUTE_CATALOG).sort()) {
    const meta = ROUTE_CATALOG[key];
    if (meta === undefined || !isDocumented(key, meta)) continue;
    const { method, path } = splitKey(key);
    const openApiPath = toOpenApiPath(path);
    // ALL has no OpenAPI spelling: expand it to the methods Elysia registers for the same path.
    const methods =
      method === "ALL"
        ? [...base.keys()].filter((k) => splitKey(k).path === path).map((k) => splitKey(k).method.toLowerCase())
        : [method.toLowerCase()];
    if (methods.length === 0) throw new Error(`ALL route with no registered methods: ${key}`);

    for (const httpMethod of methods) {
      const baseOperation = base.get(toCatalogKey(httpMethod, path));
      const pathParams = baseOperation
        ? (baseOperation.parameters ?? []).filter((param) => param.in === "path")
        : pathParamsFromPath(path);
      // An ALL expansion shares one Elysia operationId across its methods, so each method gets its own.
      const operationId =
        method === "ALL"
          ? fallbackOperationId(httpMethod, path)
          : (baseOperation?.operationId ?? fallbackOperationId(httpMethod, path));

      paths[openApiPath] ??= {};
      paths[openApiPath][httpMethod] = buildOperation(meta, operationId, describePathParameters(path, pathParams), key);
    }
    tags.add(meta.tag);
  }

  return sortKeys({
    openapi: OPENAPI_VERSION,
    info: { ...SPEC_INFO },
    servers: [{ url: "/", description: "Mesma origem que serve este documento" }],
    tags: [...tags].sort().map((name) => {
      const description = TAG_DESCRIPTIONS[name];
      return typeof description === "string" ? { name, description } : { name };
    }),
    paths,
    components: {
      securitySchemes: SECURITY_SCHEMES,
      schemas: { Error: ERROR_SCHEMA },
    },
  });
}
