// M43 HTTP handlers for the vendor portal. Use cases decide; these map Results to responses and read the request.
// Public routes (token, no session) are rate limited per client IP and per token (spec §8). Tenant routes resolve the
// caller with requireTenantContext, like the other modules.
import { Role } from "../../auth/roles.ts";
import { consumePublicQuota, type QuotaLimit } from "../../security/public-rate-limit.ts";
import { clientIp } from "../../tenant/audit.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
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
  type Failure,
  type OpenedBid,
  type Result,
} from "./vendor-bid-use-cases.ts";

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

/** Both limits are consumed before any lookup, so a rejected request never reveals whether the token exists. */
async function passPublicQuota(request: Request, token: string, deps: VendorPortalDeps): Promise<boolean> {
  const ip = clientIp(request) ?? "unknown";
  const tokenKey = hashInvitationToken(token);
  const byIp = await deps.consumeQuota(`vendor-bid:ip:${ip}`, PUBLIC_VENDOR_LIMITS.ip);
  if (!byIp) return false;
  return deps.consumeQuota(`vendor-bid:token:${tokenKey}`, PUBLIC_VENDOR_LIMITS.token);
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

// ---------------------------------------------------------------------------
// Public routes (no session; the token is the only credential)
// ---------------------------------------------------------------------------

/**
 * GET /v1/public/vendor-bids/:token. 200 with the scope and the closing date for a usable link. Unknown, expired and
 * used links answer the same 404 bid_not_found; a closed window answers 410 bid_closed. No tenant or bid data.
 */
export async function handlePublicVendorBid(
  request: Request,
  token: string,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  if (token.length === 0 || token.length > MAX_TOKEN_LENGTH) return failure(notFoundFailure());
  if (!(await passPublicQuota(request, token, deps))) return rateLimited();

  const result = await getInvitationByToken(deps.repo, { token, now: deps.now() });
  if (!result.ok) return failure(result);
  return Response.json({ scope_title: result.value.scopeTitle, closes_at: result.value.closesAt.toISOString() });
}

/**
 * POST /v1/public/vendor-bids/:token/submit. Requires Idempotency-Key and body { amount_minor, document_ref }.
 * 201 with the bid id and submission time. A used link (including a retry of a submit that already succeeded)
 * answers 409 already_submitted: the stored bid is not readable by the vendor, so no replay body is served.
 */
export async function handleSubmitVendorBid(
  request: Request,
  token: string,
  deps: VendorPortalDeps = defaultVendorPortalDeps(),
): Promise<Response> {
  if (token.length === 0 || token.length > MAX_TOKEN_LENGTH) return failure(notFoundFailure());
  if (!(await passPublicQuota(request, token, deps))) return rateLimited();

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

function notFoundFailure(): Failure {
  return { ok: false, status: 404, error: "bid_not_found", message: "Enlace de cotización inválido o vencido." };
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
    actor: { kind: "human", role: Role.ADMIN_PH, userId: ctx.userId },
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
 * opener_user_id_b. The caller must be one of the two openers and hold the role declared for their slot. A second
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
    actor: { kind: "human", role: callerRole, userId: ctx.userId },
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

function bidNotFoundFailure(): Failure {
  return { ok: false, status: 404, error: "vendor_bid_not_found", message: "La propuesta no existe en esta copropiedad." };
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
  const result: Result<OpenedBid[]> = await listOpenedBids(deps.repo, {
    actor: { kind: "human", role: viewerRole, userId: ctx.userId },
    copropertyId: ctx.copropertyId,
  });
  if (!result.ok) return failure(result);
  return Response.json({ items: result.value.map(toWireOpenedBid) });
}
