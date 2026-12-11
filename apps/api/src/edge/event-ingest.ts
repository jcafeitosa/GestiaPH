// Persists one detection event from an edge appliance (gp.edge.event.v1, ADR-031, M71 §5.1).
// The caller has already authenticated the appliance by its client certificate, which yields the coproperty and device
// it belongs to. Validation rejects any body that names another tenant or device. Writes run in a tenant transaction
// under FORCE RLS, and a duplicate event_id for the same coproperty is ignored, so MQTT redelivery is safe.
import { and, eq } from "drizzle-orm";
import { cameras, edgeDevices, edgeEvents } from "../db/schema.ts";
import { withTenantContext } from "../tenant/rls.ts";
import type { TenantContext } from "../tenant/types.ts";
import { type EdgeEvent, validateEdgeEvent } from "./event-contract.ts";

export type IngestResult =
  | { status: "stored"; eventId: string }
  | { status: "duplicate"; eventId: string }
  | { status: "rejected"; error: string };

export type CertIdentity = { coproperty_id: string; device_id: string };

/**
 * Validates and stores one event. `cert` is the identity bound to the appliance's client certificate. The device must
 * exist in that coproperty and must not be revoked; otherwise the event is rejected.
 */
export async function ingestEdgeEvent(
  ctx: TenantContext,
  body: unknown,
  cert: CertIdentity,
): Promise<IngestResult> {
  // Fail closed: the transaction tenant must be the coproperty bound to the certificate, or nothing is written.
  if (ctx.copropertyId.toLowerCase() !== cert.coproperty_id.toLowerCase()) {
    return { status: "rejected", error: "tenant context does not match the device certificate" };
  }
  const validated = validateEdgeEvent(body, cert.coproperty_id, cert.device_id);
  if (!validated.ok) return { status: "rejected", error: validated.error };
  const event: EdgeEvent = validated.value;

  return withTenantContext(ctx, async (tx) => {
    const [device] = await tx
      .select({ id: edgeDevices.id, status: edgeDevices.status })
      .from(edgeDevices)
      .where(and(eq(edgeDevices.id, cert.device_id), eq(edgeDevices.copropertyId, cert.coproperty_id)))
      .limit(1);
    if (!device) return { status: "rejected" as const, error: "device is not registered in this coproperty" };
    if (device.status !== "enrolled") return { status: "rejected" as const, error: "device is not enrolled" };

    const [camera] = await tx
      .select({ id: cameras.id })
      .from(cameras)
      .where(
        and(
          eq(cameras.copropertyId, cert.coproperty_id),
          eq(cameras.deviceId, cert.device_id),
          eq(cameras.cameraKey, event.camera_key),
        ),
      )
      .limit(1);

    // ON CONFLICT keeps the transaction usable: a unique violation would abort it.
    const inserted = await tx
      .insert(edgeEvents)
      .values({
        copropertyId: cert.coproperty_id,
        deviceId: cert.device_id,
        cameraId: camera?.id ?? null,
        eventId: event.event_id,
        kind: event.kind,
        label: event.label,
        score: event.score.toFixed(3),
        plateHash: event.plate_hash,
        snapshotRef: event.snapshot_ref,
        occurredAt: new Date(event.occurred_at),
      })
      .onConflictDoNothing({ target: [edgeEvents.copropertyId, edgeEvents.eventId] })
      .returning({ id: edgeEvents.id });
    if (inserted.length === 0) return { status: "duplicate" as const, eventId: event.event_id };
    return { status: "stored" as const, eventId: event.event_id };
  });
}
