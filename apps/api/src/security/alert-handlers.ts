// POST /v1/security/alerts (M65 slice 11). Writes the alert row and appends security.alert.raised.v1 in one tenant
// transaction. Any coproperty member may press panic; only porteria, staff and admin_ph may broadcast.
import { and, desc, eq, sql } from "drizzle-orm";
import { eventStore, securityAlerts } from "../db/schema.ts";
import { appendEvents } from "../events/event-store.ts";
import { retryOnStreamConflict } from "../events/retry-on-conflict.ts";
import { errorResponse } from "../tenant/errors.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { withTenantContext, type DbTx } from "../tenant/rls.ts";
import { ALERT_RAISED, canRaiseAlert, isPanicInCooldown, validateAlertInput } from "./alert-rules.ts";

async function currentStreamVersion(tx: DbTx, streamId: string): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(eq(eventStore.streamId, streamId));
  return Number(row?.max ?? 0);
}

export async function handleRaiseSecurityAlert(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalidBody" }, { status: 400 });
  }
  const parsed = validateAlertInput(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 422 });
  const input = parsed.value;
  if (!canRaiseAlert(input.kind, ctxOrErr.roles)) {
    return Response.json({ error: "forbiddenRole" }, { status: 403 });
  }

  // A concurrent append to the same stream aborts the whole transaction (alert row included), so the retry
  // re-runs it from the start. When retries run out the alert is not stored and the client gets 409 stream_conflict.
  const outcome = await retryOnStreamConflict(() =>
    withTenantContext(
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
            return Response.json({ error: "panicCooldown" }, { status: 429 });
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
        if (!row) return Response.json({ error: "alertNotCreated" }, { status: 500 });

        const streamId = `security_alert:${ctxOrErr.copropertyId}`;
        await appendEvents(tx, {
          copropertyId: ctxOrErr.copropertyId,
          countryCode: "CO",
          streamId,
          expectedVersion: await currentStreamVersion(tx, streamId),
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
    ),
  );
  if (!outcome.ok) return errorResponse("streamConflict");
  return outcome.value;
}
