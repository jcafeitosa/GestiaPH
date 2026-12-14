// M6 PR 1 HTTP handlers. Roles per spec M6 §3. Errors carry stable codes and es-CO messages.
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import {
  canReadUnpublished,
  decideAnnounceRoles,
  fingerprintAnnouncement,
  isAnnouncementId,
  parseIdempotencyKey,
  parseListLimit,
  validateAnnouncementInput,
} from "./announcement-rules.ts";
import {
  createAnnouncement,
  listAnnouncementDeliveries,
  listAnnouncements,
  markAnnouncementRead,
} from "./store.ts";

const MESSAGES: Record<string, { status: number; message: string }> = {
  invalid_body: { status: 400, message: "Cuerpo de la solicitud inválido." },
  idempotency_key_required: {
    status: 400,
    message: "El encabezado Idempotency-Key es obligatorio (8 a 128 caracteres).",
  },
  invalid_limit: { status: 400, message: "El límite debe ser un número entre 1 y 100." },
  invalid_title: { status: 422, message: "El título es obligatorio y admite hasta 160 caracteres." },
  invalid_content: { status: 422, message: "El contenido es obligatorio y admite hasta 4000 caracteres." },
  invalid_layer: { status: 422, message: "Capa de aviso no válida." },
  layer_not_available: { status: 422, message: "Esa capa de aviso todavía no está disponible." },
  invalid_audience: { status: 422, message: "Destinatario no válido. Usa conjunto, torre o unidad." },
  crisis_category_required: { status: 422, message: "Un aviso de crisis requiere su categoría." },
  invalid_crisis_category: { status: 422, message: "Categoría de crisis no válida. Solo aplica a seguridad física." },
  justification_required: { status: 422, message: "Un aviso de crisis requiere justificación." },
  justification_too_long: { status: 422, message: "La justificación admite hasta 500 caracteres." },
  justification_not_allowed: { status: 422, message: "La justificación solo aplica a avisos de crisis." },
  idempotency_key_reused: {
    status: 409,
    message: "Esa Idempotency-Key ya se usó con otro aviso.",
  },
  not_found: { status: 404, message: "Ese aviso no existe en este conjunto." },
};

function fail(code: string): Response {
  const entry = MESSAGES[code] ?? { status: 400, message: "Solicitud no válida." };
  return Response.json({ error: code, message: entry.message }, { status: entry.status });
}

async function readJson(request: Request): Promise<unknown | Response> {
  try {
    return await request.json();
  } catch {
    return fail("invalid_body");
  }
}

/** POST /v1/communications/announcements. Replay with the same Idempotency-Key returns the stored row with 200. */
export async function handleCreateAnnouncement(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!decideAnnounceRoles("informativo", ctx.roles).ok) return errorResponse("forbiddenRole");

  const key = parseIdempotencyKey(request.headers.get("idempotency-key"));
  if (!key.ok) return fail(key.error);

  const body = await readJson(request);
  if (body instanceof Response) return body;
  const parsed = validateAnnouncementInput(body);
  if (!parsed.ok) return fail(parsed.error);

  // Crisis narrows the role gate (admin only). Checked after validation so the 403 reflects a well-formed request.
  if (!decideAnnounceRoles(parsed.value.layer, ctx.roles).ok) return errorResponse("forbiddenRole");

  const result = await createAnnouncement(
    ctx,
    parsed.value,
    { key: key.value, fingerprint: fingerprintAnnouncement(parsed.value) },
    new Date(),
  );
  if (!result.ok) return fail(result.error);
  return Response.json(
    { announcement: result.value.record },
    { status: result.value.created ? 201 : 200 },
  );
}

/** GET /v1/communications/announcements. Every tenant member reads; non-managers read published rows only. */
export async function handleListAnnouncements(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const limit = parseListLimit(new URL(request.url).searchParams.get("limit"));
  if (!limit.ok) return fail(limit.error);
  const items = await listAnnouncements(ctx, {
    includeUnpublished: canReadUnpublished(ctx.roles),
    limit: limit.value,
    now: new Date(),
  });
  return Response.json({ items });
}

/** POST /v1/communications/announcements/:id/read. Every tenant member marks their own read (spec §3); 204, idempotent. */
export async function handleMarkAnnouncementRead(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!isAnnouncementId(id)) return fail("not_found");
  const result = await markAnnouncementRead(ctx, id, {
    includeUnpublished: canReadUnpublished(ctx.roles),
    now: new Date(),
  });
  if (!result.ok) return fail(result.error);
  return new Response(null, { status: 204 });
}

/**
 * GET /v1/communications/announcements/:id/deliveries. Managers only (spec §6: P-ADM, P-COP).
 * Returns READ RECEIPTS (`reads`), not delivery attempts: push/email `delivery_attempt` rows do not
 * exist yet (schema gap), so nothing here proves delivery on any channel.
 */
export async function handleListAnnouncementDeliveries(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!canReadUnpublished(ctx.roles)) return errorResponse("forbiddenRole");
  if (!isAnnouncementId(id)) return fail("not_found");
  const result = await listAnnouncementDeliveries(ctx, id);
  if (!result.ok) return fail(result.error);
  return Response.json({ reads: result.value });
}
