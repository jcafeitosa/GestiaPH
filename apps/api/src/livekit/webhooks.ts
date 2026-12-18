// LiveKit webhook verification (ADR-028 §7, M65 §5). A webhook is trusted only when its JWT signature and body hash
// match our API secret. Verified events of our rooms are stored as the system actor below (CEO decision, 2026-12-10).
import { WebhookReceiver, type WebhookEvent } from "livekit-server-sdk";
import { eq } from "drizzle-orm";
import { coproperties } from "../db/schema.ts";
import { appendEvents, currentStreamVersion, hasStreamEventWithPayload } from "../events/event-store.ts";
import { withTenantContext } from "../tenant/rls.ts";
import type { LiveKitConfig } from "./config.ts";
import { parseRoomName } from "./rooms.ts";
import { logError } from "../observability/logger.ts";

export type VerifiedWebhook = {
  event: string;
  copropertyId: string;
  kind: string;
  resourceId: string;
  raw: WebhookEvent;
};

/**
 * Throws when the signature, the body hash or the expiry does not match. Returns null when the event is not about a
 * room of ours (a signed event with a foreign room name is accepted by LiveKit but is not ours to store).
 */
export async function verifyWebhook(
  config: LiveKitConfig,
  body: string,
  authHeader: string | undefined,
): Promise<VerifiedWebhook | null> {
  if (!authHeader) throw new Error("missing Authorization header");
  const receiver = new WebhookReceiver(config.apiKey, config.apiSecret);
  const event = await receiver.receive(body, authHeader);
  const roomName = event.room?.name;
  if (!roomName) return null;
  const parsed = parseRoomName(roomName);
  if (!parsed) return null;
  return { event: event.event, ...parsed, raw: event };
}

/** Webhook actor (CEO decision, 2026-12-10): a system actor with no user. Stored in the event store actor column. */
export const WEBHOOK_ACTOR = "system:livekit-webhook";
const NO_MANAGEMENT_COMPANY = "00000000-0000-0000-0000-000000000000";

/** LiveKit webhook events we keep, mapped to `call.room.<fact>.v1`. Anything else is acknowledged and dropped. */
const STORED_EVENTS = [
  "room_started",
  "room_finished",
  "participant_joined",
  "participant_left",
  "egress_started",
  "egress_ended",
] as const;

export function webhookEventType(event: string): string | null {
  return (STORED_EVENTS as readonly string[]).includes(event) ? `call.room.${event}.v1` : null;
}

/**
 * Stores a verified webhook event in the event store of the tenant named by the room we issued. The tenant is validated
 * against the database first: under the app role and the claimed coproperty scope, the coproperty row is only visible if
 * it exists, so a signed event naming a coproperty that does not exist writes nothing. Idempotent on the LiveKit event
 * id, so a LiveKit retry does not duplicate. Returns "stored", "duplicate", "unknownTenant" or "ignored".
 */
export async function persistWebhookEvent(
  verified: VerifiedWebhook,
): Promise<"stored" | "duplicate" | "unknownTenant" | "ignored"> {
  const type = webhookEventType(verified.event);
  if (!type) return "ignored";
  const room = verified.raw.room?.name ?? "";
  const eventId = verified.raw.id || null;
  // Not inside runInRequestTx (this route does not use it), so this opens its own short transaction as the app role.
  return withTenantContext(
    {
      userId: WEBHOOK_ACTOR,
      copropertyId: verified.copropertyId,
      managementCompanyId: NO_MANAGEMENT_COMPANY,
    },
    async (tx) => {
      const [cop] = await tx
        .select({ countryCode: coproperties.countryCode })
        .from(coproperties)
        .where(eq(coproperties.id, verified.copropertyId))
        .limit(1);
      if (!cop) return "unknownTenant" as const;

      const streamId = `call_room:${room}`;
      if (eventId) {
        const duplicate = await hasStreamEventWithPayload(
          tx,
          verified.copropertyId,
          streamId,
          "livekit_event_id",
          eventId,
        );
        if (duplicate) return "duplicate" as const;
      }
      await appendEvents(tx, {
        copropertyId: verified.copropertyId,
        countryCode: cop.countryCode,
        streamId,
        expectedVersion: await currentStreamVersion(tx, verified.copropertyId, streamId),
        events: [
          {
            type,
            payload: {
              livekit_event_id: eventId,
              room,
              kind: verified.kind,
              resource_id: verified.resourceId,
              participant_identity: verified.raw.participant?.identity ?? null,
              created_at: Number(verified.raw.createdAt ?? 0),
            },
            actorUserId: WEBHOOK_ACTOR,
          },
        ],
      });
      return "stored" as const;
    },
  );
}

/**
 * POST /v1/livekit/webhook. LiveKit signs the raw body, so it is read as text and never parsed before verification.
 * Bad or missing signature: 401. A signed event for a room that is not ours or names an unknown coproperty: 204.
 * A verified event of ours is stored as the system actor and answered 202; a storage failure answers 500 so LiveKit retries.
 */
export async function handleLiveKitWebhook(
  request: Request,
  config: LiveKitConfig | null,
  persist: typeof persistWebhookEvent = persistWebhookEvent,
): Promise<Response> {
  if (!config) return Response.json({ error: "livekit_not_configured", message: "El servicio de video no está configurado." }, { status: 503 });
  const body = await request.text();
  let verified: VerifiedWebhook | null;
  try {
    verified = await verifyWebhook(config, body, request.headers.get("authorization") ?? undefined);
  } catch {
    return Response.json({ error: "invalid_signature", message: "La firma de la solicitud no es válida." }, { status: 401 });
  }
  if (!verified) return new Response(null, { status: 204 });
  try {
    const result = await persist(verified);
    if (result === "unknownTenant") return new Response(null, { status: 204 });
    return Response.json({ accepted: true, event: verified.event, result }, { status: 202 });
  } catch (error) {
    logError("livekit_webhook_persist_failed", { event: verified.event }, error);
    return Response.json({ error: "persist_failed", message: "No pudimos registrar el evento. Intenta de nuevo." }, { status: 500 });
  }
}
