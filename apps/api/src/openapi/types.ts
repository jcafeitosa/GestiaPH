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
 * - agent: an M42 agent, identified by the signed agent token (X-Agent-Token). No session, no coproperty header: the
 *          coproperty comes from the token.
 */
export type RouteAccess = "tenant" | "platform" | "session" | "public" | "secret" | "delegated" | "agent";

/** A request header the route reads, documented as an OpenAPI header parameter (not a security scheme). */
export interface RouteHeader {
  name: string;
  description: string;
  required: boolean;
}

/** A refusal the route answers with its own body (not the shared Error schema), documented next to successStatus. */
export interface RouteRefusal {
  status: number;
  description: string;
  /** Zod schema of the refusal body. */
  response: ZodType;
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
  /** True when a POST/PUT/PATCH/DELETE route reads no request body (the inventory then does not require `body`). */
  noBody?: true;
  /** Zod schema of the query string, when the route takes one. */
  query?: ZodType;
  /**
   * Client-error statuses the handler answers for a bad body or query, documented on the route. Default: 400 and 422
   * when the route takes a body or a query. Set it when the handler validates in its own code and answers differently.
   */
  validationErrors?: readonly ("400" | "422")[];
  /** Zod schema of the 2xx JSON response. */
  response?: ZodType;
  /** Media type of the success body when it is not JSON (e.g. "text/csv"). Default application/json. */
  responseContentType?: string;
  /** Success status code (default 200). */
  successStatus?: number;
  /**
   * Refusal statuses the handler answers besides successStatus, each with its body (e.g. a closed gate 409 next to an
   * open-gate 501). Documented as the route's own responses; the status must match the handler's errorResponse.
   */
  refusals?: readonly RouteRefusal[];
  /** Request headers the route reads beyond the session (e.g. X-Vendor-Token, Idempotency-Key). */
  headers?: readonly RouteHeader[];
  /** Set only for routes that exist solely in dev/test (GESTIAPH_E0_DEV_AUTH). */
  devOnly?: boolean;
}

/** Key format: "METHOD /path/:param" exactly as Elysia reports it in app.routes. */
export type RouteKey = string;
