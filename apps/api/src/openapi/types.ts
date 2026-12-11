import type { ZodType } from "zod";

/**
 * How a route authenticates its caller. The route catalog (catalog.ts) declares one per route and the
 * contract suites (route-contract.test.ts, route-cross-tenant.test.ts) derive their cases from it.
 *
 * - tenant: Better Auth session (dev header x-dev-user-id under E0 dev auth) + X-Coproperty-Id + membership role.
 *           Always scoped to one coproperty: the cross-tenant suite sends a member of A with X-Coproperty-Id of B and expects 403.
 * - platform: L0 platform role grant (platform_role_grant) + MFA. Not tenant scoped.
 * - session: authenticated user without a coproperty (memberships, accept invitation, /v1/me).
 * - public: no credentials (health, well-known metadata, public bids, OAuth stubs).
 * - secret: machine-to-machine secret or signature (Wompi webhook/signature, RADIUS shared secret).
 * - delegated: the route hands auth to another subsystem (Better Auth /api/auth/*).
 */
export type RouteAccess = "tenant" | "platform" | "session" | "public" | "secret" | "delegated";

/** A request header the route reads, documented as an OpenAPI header parameter (not a security scheme). */
export interface RouteHeader {
  name: string;
  description: string;
  required: boolean;
}

export interface RouteMeta {
  access: RouteAccess;
  /** One-line summary shown in the spec (English, imperative). */
  summary: string;
  /** Spec tag: the module name (pqrs, platform-sales, wifi, ...). */
  tag: string;
  /** Roles allowed (Role.* values as strings). Empty/omitted for public/secret/delegated, and for tenant routes open to any member. */
  roles?: readonly string[];
  /** Zod schema of the request body, when the route takes one. JSON unless bodyContentType says otherwise. */
  body?: ZodType;
  /** Media type of the request body when it is not JSON (multipart uploads). Default application/json. */
  bodyContentType?: "application/json" | "multipart/form-data";
  /** Media type of a 2xx response without a zod schema, such as a file download. Documented as an opaque binary string. */
  responseContentType?: string;
  /** True when a POST/PUT/PATCH/DELETE route reads no request body (the inventory then does not require `body`). */
  noBody?: true;
  /** Zod schema of the query string, when the route takes one. */
  query?: ZodType;
  /** Zod schema of the 2xx JSON response. */
  response?: ZodType;
  /** Success status code (default 200). */
  successStatus?: number;
  /** Request headers the route reads beyond the session (e.g. X-Vendor-Token, Idempotency-Key). */
  headers?: readonly RouteHeader[];
  /** Set only for routes that exist solely in dev/test (GESTIAPH_E0_DEV_AUTH). */
  devOnly?: boolean;
}

/** Key format: "METHOD /path/:param" exactly as Elysia reports it in app.routes. */
export type RouteKey = string;
