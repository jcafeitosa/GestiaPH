// Push subscription routes (M65 push slice). Rows live under tenant RLS and are scoped to the calling user here:
// RLS isolates the coproperty, the handlers isolate the user (one user never reads or removes another's endpoint).
import { and, eq } from "drizzle-orm";
import { pushSubscriptions } from "../db/schema.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { withTenantContext } from "../tenant/rls.ts";
import { loadVapidConfig } from "./web-push-provider.ts";
import { isValidPushEndpoint, validatePushSubscription } from "./push-rules.ts";

/** GET /v1/push/vapid-public-key: the browser needs it for PushManager.subscribe. The public key is not a secret. */
export async function handleVapidPublicKey(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const config = loadVapidConfig();
  if (!config) return Response.json(
    { error: "push_not_configured", message: "Las notificaciones push no están configuradas en este entorno." },
    { status: 503 },
  );
  return Response.json({ publicKey: config.publicKey });
}

/** POST /v1/push/subscriptions. Idempotent per (user, endpoint): a repeat subscribe answers 200 and changes nothing. */
export async function handleSubscribePush(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "invalid_body", message: "El cuerpo de la solicitud no es válido." },
      { status: 400 },
    );
  }
  const parsed = validatePushSubscription(body);
  if (!parsed.ok) return Response.json({ error: parsed.error, message: parsed.message }, { status: 422 });

  return withTenantContext(
    { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
    async (tx) => {
      const inserted = await tx
        .insert(pushSubscriptions)
        .values({
          copropertyId: ctxOrErr.copropertyId,
          userId: ctxOrErr.userId,
          endpoint: parsed.value.endpoint,
          p256dh: parsed.value.p256dh,
          auth: parsed.value.auth,
        })
        .onConflictDoNothing()
        .returning({ id: pushSubscriptions.id });
      return Response.json({ subscribed: true }, { status: inserted.length > 0 ? 201 : 200 });
    },
  );
}

/** DELETE /v1/push/subscriptions with { endpoint }. Only the caller's own row; an unknown endpoint is a 204 too. */
export async function handleUnsubscribePush(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "invalid_body", message: "El cuerpo de la solicitud no es válido." },
      { status: 400 },
    );
  }
  const endpoint = (body as { endpoint?: unknown } | null)?.endpoint;
  if (typeof endpoint !== "string" || !isValidPushEndpoint(endpoint)) {
    return Response.json(
      { error: "invalid_endpoint", message: "El endpoint de notificaciones no es válido. Debe ser una URL https." },
      { status: 422 },
    );
  }

  return withTenantContext(
    { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
    async (tx) => {
      await tx
        .delete(pushSubscriptions)
        .where(and(eq(pushSubscriptions.userId, ctxOrErr.userId), eq(pushSubscriptions.endpoint, endpoint)));
      return new Response(null, { status: 204 });
    },
  );
}
