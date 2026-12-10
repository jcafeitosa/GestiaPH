// M43 HTTP handlers for the vendor portal. Use cases decide; these map Results to responses and read the request.
// Public routes (token, no session) carry the token in the X-Vendor-Token header, never in the path, so it stays out of
// access logs and proxy logs (B3). They are rate limited per client IP and per token (spec §8). Tenant routes resolve
// the caller with requireTenantContext, like the other modules.
import { Role } from "../../auth/roles.ts";
import { consumePublicQuota, type QuotaLimit } from "../../security/public-rate-limit.ts";
import { clientIp } from "../../tenant/audit.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { DrizzleVendorBidRepository } from "./vendor-bid-drizzle-repository.ts";
import { hashInvitationToken } from "./vendor-bid-domain.ts";
import type { VendorBidRepository } from "./vendor-bid-repository.ts";
import {
  BID_VIEWER_ROLES,
  getInvitationByToken,
  isValidIdempotencyKey,
  issueInvitation,
  listOpenedBids,
  openBid,
  submitBid,
  type Actor,
  type Failure,
  type OpenedBid,
  type Result,
} from "./vendor-bid-use-cases.ts";

/** Header that carries the single-use token on the public routes. */
export const VENDOR_TOKEN_HEADER = "x-vendor-token";

/**
 * Provisional limits (spec M43 §8: "[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]"). Set here so they are visible
 * and testable. The IP limit bounds a scanner; the token limit bounds guessing and repeated submits of one link.
 */
export const PUBLIC_VENDOR_LIMITS = {
  ip: { max: 60, windowMs: 10 * 60_000 } satisfies QuotaLimit,
  token: { max: 20, windowMs: 60 * 60_000 } satisfies QuotaLimit,
};

export type VendorPortalDeps = {
  repo: VendorBidRepository;
  consumeQuota: (key: string, limit: QuotaLimit) => Promise<boolean>;
  now: () => Date;
};

export function defaultVendorPortalDeps(): VendorPortalDeps {
  return {
    repo: new DrizzleVendorBidRepository(),
    consumeQuota: (key, limit) => consumePublicQuota(key, limit),
    now: () => new Date(),
  };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TOKEN_LENGTH = 256;

function failure(result: Failure): Response {
  return Response.json({ error: result.error, message: result.message }, { status: result.status });
}

function rateLimited(): Response {
  return Response.json(
    { error: "rate_limited", message: "Demasiados intentos. Intenta de nuevo más tarde." },
    { status: 429 },
  );
}

/** The one 404 for every unusable link: unknown, expired, used, malformed, or a denied token quota (no oracle). */
function bidNotFound(): Response {
  return failure(notFoundFailure());
}

function notFoundFailure(): Failure {
  return { ok: false, status: 404, error: "bid_not_found", message: "Enlace de cotización inválido o vencido." };
}

function bidNotFoundFailure(): Failure {
  return { ok: false, status: 404, error: "vendor_bid_not_found", message: "La propuesta no existe en esta copropiedad." };
}

/**
 * Admission for a public request, in this order (no existence oracle):
 *  1. The client IP must be known. Without it the request fails closed (400); no shared "unknown" bucket.
 *  2. The IP quota is charged for every request, before any token lookup, so a 429 says nothing about the token.
 *  3. The token is looked up read-only. An unknown token stops here: no quota row is ever created for it.
 *  4. A known token is charged to its own quota. When that quota is used up the answer is the same 404 an unknown
 *     token gets, so a denied quota does not reveal that the token exists.
 * Returns the response to send when the request is refused, or null when it is admitted.
 */
async function admitPublicRequest(request: Request, token: string, deps: VendorPortalDeps): Promise<Response | null> {
  const ip = clientIp(request);
  if (!ip) {
    return Response.json(
      { error: "client_ip_required", message: "No se pudo identificar la conexión. Intenta de nuevo más tarde." },
      { status: 400 },
    );
  }
  if (!(await deps.consumeQuota(`vendor-bid:ip:${ip}`, PUBLIC_VENDOR_LIMITS.ip))) return rateLimited();

  if (token.length === 0 || token.length > MAX_TOKEN_LENGTH) return bidNotFound();
  const tokenHash = hashInvitationToken(token);
  const known = await deps.repo.findInvitationByTokenHash(tokenHash);
  if (!known) return bidNotFound();
  if (!(await deps.consumeQuota(`vendor-bid:token:${tokenHash}`, PUBLIC_VENDOR_LIMITS.token))) return bidNotFound();
  return null;
}

/** The token from the X-Vendor-Token header. Missing or blank reads as "" and is then answered as unknown. */
function readVendorToken(request: Request): string {
  return request.headers.get(VENDOR_TOKEN_HEADER)?.trim() ?? "";
}

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  const parsed: unknown = await request.json().catch(() => undefined);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Wire shape of an opened bid. Snake_case on the wire; no coproperty id and no sealed payload reference. */
function toWireOpenedBid(bid: OpenedBid) {
  return {
    bid_id: bid.id,
    amount_minor: bid.amountMinor,
    currency: bid.currency,
    document_ref: bid.documentRef,
    submitted_at: bid.submittedAt.toISOString(),
    opened_at: bid.openedAt.toISOString(),
    opened_by_roles: bid.openedByRoles,
  };
}

/**
 * Actor kind for a tenant principal (S5). Only an explicit "human" passes; any other value counts as an agent, so an
 * unknown principal fails closed (agents never issue invitations or open bids, ADR-019 §3). The session guard sets
 * "human": no agent can authenticate on this API yet (M52 RN-13/14, D-9).
 */
export function actorKindOf(ctx: Pick<TenantContext, "principalKind">): Actor["kind"] {
  return ctx.principalKind === "human" ? "human" : "agent";
}

// ---------------------------------------------------------------------------
// Public routes (no session; the token is the only credential, sent in X-Vendor-Token)
// ---------------------------------------------------------------------------

/**
 * GET /v1/public/vendor-bids/lookup, header X-Vendor-Token. 200 with the scope and the closing date for a usable link.
 * Unknown, expired and used links answer the same 404 bid_not_found; a closed window answers 410 bid_closed.
 */
export async function handlePublicVendorBidLookup(
  request: Request,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  const token = readVendorToken(request);
  const refused = await admitPublicRequest(request, token, deps);
  if (refused) return refused;

  const result = await getInvitationByToken(deps.repo, { token, now: deps.now() });
  if (!result.ok) return failure(result);
  return Response.json({ scope_title: result.value.scopeTitle, closes_at: result.value.closesAt.toISOString() });
}

/**
 * POST /v1/public/vendor-bids/submit, header X-Vendor-Token. Requires Idempotency-Key and body
 * { amount_minor, document_ref }. 201 with the bid id and submission time. A used link answers 409 already_submitted
 * (its bid is not readable by the vendor, so no replay body is served). A reused Idempotency-Key answers 409
 * idempotency_key_conflict.
 */
export async function handleSubmitVendorBid(
  request: Request,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  const token = readVendorToken(request);
  const refused = await admitPublicRequest(request, token, deps);
  if (refused) return refused;

  const body = await readJsonObject(request);
  if (!body) return Response.json({ error: "invalid_body", message: "El cuerpo debe ser un objeto JSON." }, { status: 400 });

  const result = await submitBid(deps.repo, {
    token,
    idempotencyKey: request.headers.get("idempotency-key"),
    amountMinor: body.amount_minor,
    documentRef: body.document_ref,
    now: deps.now(),
  });
  if (!result.ok) return failure(result);
  return Response.json(
    { id: result.value.id, submitted_at: result.value.submittedAt.toISOString() },
    { status: 201 },
  );
}

/**
 * The old token-in-path shapes (GET /v1/public/vendor-bids/:token and POST .../:token/submit). They answer the same 404
 * as an unknown link, and never read the path segment, so a link pasted into the old shape reveals nothing and stores
 * nothing. The path is still logged; log redaction masks it (observability/redact.ts).
 */
export function handleLegacyVendorBidPath(): Response {
  return bidNotFound();
}

// ---------------------------------------------------------------------------
// Tenant routes (session and X-Coproperty-Id)
// ---------------------------------------------------------------------------

/** POST /v1/vendor-invitations. admin_ph only (D-2). 201 with the clear token, returned once. */
export async function handleCreateVendorInvitation(
  request: Request,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!ctx.roles.includes(Role.ADMIN_PH)) {
    return failure({ ok: false, status: 403, error: "forbidden_role", message: "Tu rol no tiene permiso para esta acción." });
  }

  const body = await readJsonObject(request);
  if (!body) return Response.json({ error: "invalid_body", message: "El cuerpo debe ser un objeto JSON." }, { status: 400 });

  const result = await issueInvitation(deps.repo, {
    actor: { kind: actorKindOf(ctx), role: Role.ADMIN_PH, userId: ctx.userId },
    copropertyId: ctx.copropertyId,
    scopeTitle: asString(body.scope_title),
    contactEmail: asString(body.contact_email),
    closesAt: new Date(asString(body.closes_at)),
    now: deps.now(),
  });
  if (!result.ok) return failure(result);
  return Response.json(
    {
      id: result.value.id,
      scope_title: result.value.scopeTitle,
      closes_at: result.value.closesAt.toISOString(),
      expires_at: result.value.expiresAt.toISOString(),
      token: result.value.token,
    },
    { status: 201 },
  );
}

/**
 * POST /v1/vendor-bids/:id/opening. Idempotency-Key required. Body: opener_role_a, opener_role_b, opener_user_id_a,
 * opener_user_id_b. The caller must be one of the two openers and hold the role declared for their slot. Both openers
 * are then checked as members of this coproperty with their roles, inside the opening's transaction (B1). A second
 * opening of the same bid is 409 bid_already_opened (the unique index is the idempotency guard).
 */
export async function handleOpenVendorBid(
  request: Request,
  bidId: string,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  if (!UUID_PATTERN.test(bidId)) return failure(bidNotFoundFailure());
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;

  if (!isValidIdempotencyKey(request.headers.get("idempotency-key"))) {
    return failure({
      ok: false,
      status: 400,
      error: "missing_idempotency_key",
      message: "Idempotency-Key es obligatorio (8 a 128 caracteres).",
    });
  }
  const body = await readJsonObject(request);
  if (!body) return Response.json({ error: "invalid_body", message: "El cuerpo debe ser un objeto JSON." }, { status: 400 });

  const roleA = asString(body.opener_role_a);
  const roleB = asString(body.opener_role_b);
  const userIdA = asString(body.opener_user_id_a);
  const userIdB = asString(body.opener_user_id_b);
  const callerRole = userIdA === ctx.userId ? roleA : userIdB === ctx.userId ? roleB : null;
  if (!callerRole || !(ctx.roles as string[]).includes(callerRole)) {
    return failure({ ok: false, status: 403, error: "forbidden_role", message: "Tu rol no tiene permiso para esta acción." });
  }

  const result = await openBid(deps.repo, {
    actor: { kind: actorKindOf(ctx), role: callerRole, userId: ctx.userId },
    copropertyId: ctx.copropertyId,
    bidId,
    openerRoleA: roleA,
    openerRoleB: roleB,
    openerUserIdA: userIdA,
    openerUserIdB: userIdB,
    now: deps.now(),
  });
  if (!result.ok) return failure(result);
  return Response.json(toWireOpenedBid(result.value));
}

/** GET /v1/vendor-bids?status=opened. Opened bids only, for the viewer roles of the coproperty (RN-2). */
export async function handleListVendorBids(
  request: Request,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  const status = new URL(request.url).searchParams.get("status");
  if (status !== "opened") {
    return failure({ ok: false, status: 422, error: "invalid_status", message: "El estado debe ser opened." });
  }
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;

  const viewerRole = ctx.roles.find((role) => BID_VIEWER_ROLES.includes(role));
  if (!viewerRole) {
    return failure({ ok: false, status: 403, error: "forbidden_role", message: "Tu rol no tiene permiso para esta acción." });
  }
  // Before any opening the list is empty for every role, admin_ph included (RN-2: nothing shows, not even a count).
  const result: Result<OpenedBid[]> = await listOpenedBids(deps.repo, {
    actor: { kind: actorKindOf(ctx), role: viewerRole, userId: ctx.userId },
    copropertyId: ctx.copropertyId,
  });
  if (!result.ok) return failure(result);
  return Response.json({ items: result.value.map(toWireOpenedBid) });
}
