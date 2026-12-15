// POST /v1/security/alerts (M65 slice 11). Writes the alert row and appends security.alert.raised.v1 in one tenant
// transaction. Any coproperty member may press panic; only porteria, staff and admin_ph may broadcast.
import { and, desc, eq } from "drizzle-orm";
import { securityAlerts } from "../db/schema.ts";
import { appendEventsAtCurrentVersion, StreamVersionConflictError } from "../events/event-store.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { withTenantContext } from "../tenant/rls.ts";
import { ALERT_RAISED, canRaiseAlert, isPanicInCooldown, validateAlertInput } from "./alert-rules.ts";
import { copropertyCountryCode } from "../tenant/country.ts";

/**
 * A version conflict that outlives the retries (appendEventsAtCurrentVersion retries three times) rolls the whole
 * transaction back, the alert row included. Nothing was committed, so answer 503 and let the caller send it again.
 * The catch sits outside the transaction on purpose: inside it, the alert row would still commit without its event.
 */
export async function handleRaiseSecurityAlert(request: Request): Promise<Response> {
  try {
    return await raiseSecurityAlert(request);
  } catch (err) {
    if (err instanceof StreamVersionConflictError) {
      return Response.json(
        { error: "alert_busy", message: "No pudimos registrar la alerta por un envío simultáneo. Intenta de nuevo." },
        { status: 503, headers: { "Retry-After": "1" } },
      );
    }
    throw err;
  }
}

async function raiseSecurityAlert(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_body", message: "El cuerpo de la solicitud no es válido." }, { status: 400 });
  }
  const parsed = validateAlertInput(body);
  if (!parsed.ok) return Response.json({ error: parsed.error, message: parsed.message }, { status: 422 });
  const input = parsed.value;
  if (!canRaiseAlert(input.kind, ctxOrErr.roles)) {
    return Response.json(
      { error: "forbidden_role", message: "Tu rol no puede emitir esta alerta. Contacta al administrador del conjunto." },
      { status: 403 },
    );
  }

  return withTenantContext(
    { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
    async (tx) => {
      if (input.kind === "panic") {
        const [last] = await tx
          .select({ createdAt: securityAlerts.createdAt })
          .from(securityAlerts)
          .where(and(eq(securityAlerts.raisedByUserId, ctxOrErr.userId), eq(securityAlerts.kind, "panic")))
          .orderBy(desc(securityAlerts.createdAt))
          .limit(1);
        if (isPanicInCooldown(last?.createdAt ?? null, new Date())) {
          return Response.json(
            { error: "panic_cooldown", message: "Ya enviaste una alerta de pánico hace poco. Espera antes de intentarlo de nuevo." },
            { status: 429 },
          );
        }
      }
      const [row] = await tx
        .insert(securityAlerts)
        .values({
          copropertyId: ctxOrErr.copropertyId,
          kind: input.kind,
          raisedByUserId: ctxOrErr.userId,
          message: input.message,
          location: input.location,
        })
        .returning({ id: securityAlerts.id, createdAt: securityAlerts.createdAt });
      if (!row) {
        return Response.json({ error: "alert_not_created", message: "No pudimos registrar la alerta. Intenta de nuevo." }, { status: 500 });
      }

      await appendEventsAtCurrentVersion(tx, {
        copropertyId: ctxOrErr.copropertyId,
        countryCode: await copropertyCountryCode(tx, ctxOrErr.copropertyId),
        streamId: `security_alert:${ctxOrErr.copropertyId}`,
        events: [
          {
            type: ALERT_RAISED,
            payload: { alert_id: row.id, kind: input.kind },
            actorUserId: ctxOrErr.userId,
          },
        ],
      });
      return Response.json({ id: row.id, kind: input.kind, createdAt: row.createdAt }, { status: 201 });
    },
  );
}
