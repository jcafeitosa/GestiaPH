// M43 HTTP handlers for the vendor portal. Use cases decide; these map Results to responses and read the request.
// Public routes (token, no session) carry the token in the X-Vendor-Token header, never in the path, so it stays out of
// access logs and proxy logs (B3). They are rate limited per client IP and per token (spec §8). Tenant routes resolve
// the caller with requireTenantContext, like the other modules.
// The opening is two requests (D-12): opener A requests it, opener B countersigns it in his own session. No request
// body names a second opener.
import { createHash } from "node:crypto";
import { Role } from "../../auth/roles.ts";
import { env } from "../../env.ts";
import { rateLimitIpKey } from "../../security/client-ip.ts";
import { consumePublicQuota, type QuotaLimit } from "../../security/public-rate-limit.ts";
import { clientIp } from "../../tenant/audit.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { DrizzleVendorBidRepository } from "./vendor-bid-drizzle-repository.ts";
import { hashInvitationToken, isOpeningRole } from "./vendor-bid-domain.ts";
import type { VendorBidRepository } from "./vendor-bid-repository.ts";
import { BidSealError, loadBidSealKeyring, type BidSealKeyring } from "./vendor-bid-seal.ts";
import {
  BID_VIEWER_ROLES,
  countersignBidOpening,
  getInvitationByToken,
  issueInvitation,
  listOpenedBids,
  listPendingBidOpenings,
  requestBidOpening,
  submitBid,
  type Actor,
  type Failure,
  type OpenedBid,
  type OpeningApprovalView,
  type PendingOpeningView,
  type Result,
} from "./vendor-bid-use-cases.ts";
import { logError } from "../../observability/logger.ts";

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
  /** Master keys for the sealed payload (CISO M3 §2). Throws BidSealError when they are missing or malformed. */
  keyring: () => BidSealKeyring;
};

export function defaultVendorPortalDeps(): VendorPortalDeps {
  return {
    repo: new DrizzleVendorBidRepository(),
    consumeQuota: (key, limit) => consumePublicQuota(key, limit),
    now: () => new Date(),
    keyring: () => loadBidSealKeyring(env.VENDOR_BID_SEAL, env.NODE_ENV),
  };
}

/**
 * Fails closed: with no usable master key the request gets a 500 and nothing is stored (no clear fallback).
 * The message names the missing configuration, never a value.
 */
function sealKeyringOrFailure(deps: VendorPortalDeps): BidSealKeyring | Response {
  try {
    return deps.keyring();
  } catch (err) {
    if (!(err instanceof BidSealError)) throw err;
    logError("vendor_bid_seal_unavailable", { reason: err.reason });
    return Response.json(
      { error: "vendor_bid_seal_unavailable", message: "El cifrado de propuestas no está configurado. Avisa al administrador." },
      { status: 500 },
    );
  }
}

/**
 * Lazy keyring for the submit route: the use case calls it only after the token and the invitation are usable (fix 6),
 * so a seal configuration error is never visible to a caller without a live link. The failure is logged here and
 * answered as vendor_bid_seal_unavailable by the use case.
 */
function lazySealKeyring(deps: VendorPortalDeps): () => BidSealKeyring {
  return () => {
    try {
      return deps.keyring();
    } catch (err) {
      if (err instanceof BidSealError) logError("vendor_bid_seal_unavailable", { reason: err.reason });
      throw err;
    }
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

/**
 * Rate-limit key for a client IP (spec §8). The IP is hashed, so the rate_limit table never holds it in clear. An
 * unkeyed SHA-256 of an IPv4 address can be enumerated, so this keeps the table free of plain addresses but is not a
 * secret-keyed pseudonym.
 */
export function ipQuotaKey(ip: string): string {
  return `vendor-bid:ip:${createHash("sha256").update(rateLimitIpKey(ip), "utf8").digest("hex")}`;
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
  if (!(await deps.consumeQuota(ipQuotaKey(ip), PUBLIC_VENDOR_LIMITS.ip))) return rateLimited();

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

/** The first consejo role the session holds, as the actor's role (the use cases re-check what they need). */
function openingRoleOf(roles: readonly string[]): string {
  return roles.find((role) => isOpeningRole(role)) ?? "";
}

/** Wire shape of a pending opening approval (the requester's user id is never sent). */
function toWireApproval(approval: OpeningApprovalView) {
  return {
    bid_id: approval.bidId,
    opener_role: approval.openerRole,
    status: "pending",
    requested_at: approval.requestedAt.toISOString(),
    expires_at: approval.expiresAt.toISOString(),
  };
}

function toWirePending(row: PendingOpeningView) {
  return {
    bid_id: row.bidId,
    opener_role: row.openerRole,
    requested_at: row.requestedAt.toISOString(),
    expires_at: row.expiresAt.toISOString(),
    requested_by_you: row.requestedByYou,
  };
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
 * (its bid is not readable by the vendor, so no replay body is served). The Idempotency-Key is unique per invitation
 * (fix 7): the same key on another invitation is accepted.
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
    keyring: lazySealKeyring(deps),
  });
  if (!result.ok) return failure(result);
  return Response.json(
    { id: result.value.id, submitted_at: result.value.submittedAt.toISOString() },
    { status: 201 },
  );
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
 * POST /v1/vendor-bids/:id/opening (opener A). Records a pending approval for the bid, with A's user id and role taken
 * from this session (the optional body `role` picks one of A's consejo roles). Requires Idempotency-Key, stored with the
 * approval. 201 when recorded, 200 when the same request is repeated with the same key. Expires in 24 h (D-12).
 */
export async function handleRequestVendorBidOpening(
  request: Request,
  bidId: string,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  if (!UUID_PATTERN.test(bidId)) return failure(bidNotFoundFailure());
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;

  const body = (await readJsonObject(request)) ?? {};
  const result = await requestBidOpening(deps.repo, {
    actor: { kind: actorKindOf(ctx), role: openingRoleOf(ctx.roles), userId: ctx.userId },
    copropertyId: ctx.copropertyId,
    bidId,
    heldRoles: ctx.roles,
    requestedRole: body.role === undefined ? undefined : asString(body.role),
    idempotencyKey: request.headers.get("idempotency-key"),
    now: deps.now(),
  });
  if (!result.ok) return failure(result);
  return Response.json(toWireApproval(result.value.approval), { status: result.value.replayed ? 200 : 201 });
}

/**
 * POST /v1/vendor-bids/:id/opening/countersign (opener B, his own session). Completes the opening of a bid with a pending
 * approval: B's user id and role come from this session, A's from the approval. No body. 200 with the opened bid.
 */
export async function handleCountersignVendorBidOpening(
  request: Request,
  bidId: string,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  if (!UUID_PATTERN.test(bidId)) return failure(bidNotFoundFailure());
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!ctx.roles.some((role) => isOpeningRole(role))) {
    return failure({ ok: false, status: 403, error: "forbidden_role", message: "Tu rol no tiene permiso para esta acción." });
  }

  const keyring = sealKeyringOrFailure(deps);
  if (keyring instanceof Response) return keyring;
  const result = await countersignBidOpening(deps.repo, {
    actor: { kind: actorKindOf(ctx), role: openingRoleOf(ctx.roles), userId: ctx.userId },
    copropertyId: ctx.copropertyId,
    bidId,
    now: deps.now(),
    keyring,
  });
  if (!result.ok) return failure(result);
  return Response.json(toWireOpenedBid(result.value));
}

/**
 * GET /v1/vendor-bids?status=opened | pending_opening.
 *  - opened: opened bids, for the viewer roles of the coproperty (RN-2).
 *  - pending_opening: pending opening approvals (no amounts), for the two consejo roles only (D-12).
 */
export async function handleListVendorBids(
  request: Request,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  // No status means the opened list (the original GET shape); auth and coproperty checks still run first below.
  const status = new URL(request.url).searchParams.get("status") ?? "opened";
  if (status !== "opened" && status !== "pending_opening") {
    return failure({ ok: false, status: 422, error: "invalid_status", message: "El estado debe ser opened o pending_opening." });
  }
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;

  if (status === "pending_opening") {
    const role = openingRoleOf(ctx.roles);
    if (!role) {
      return failure({ ok: false, status: 403, error: "forbidden_role", message: "Tu rol no tiene permiso para esta acción." });
    }
    const pending = await listPendingBidOpenings(deps.repo, {
      actor: { kind: actorKindOf(ctx), role, userId: ctx.userId },
      copropertyId: ctx.copropertyId,
      now: deps.now(),
    });
    if (!pending.ok) return failure(pending);
    return Response.json({ items: pending.value.map(toWirePending) });
  }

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
