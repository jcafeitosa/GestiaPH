// Recording routes (M65 §5 slice 4, G-LK-REC): consent per participant, then the egress start only through
// decideRecordingStart. Every write runs in a tenant transaction and is appended to the event store.
import { EgressClient, EncodedFileOutput, EncodedFileType, RoomServiceClient } from "livekit-server-sdk";
import { and, eq, sql } from "drizzle-orm";
import { eventStore, recordingConsents } from "../db/schema.ts";
import { appendEvents, EVENT_TYPE_PATTERN } from "../events/event-store.ts";
import { retryOnStreamConflict } from "../events/retry-on-conflict.ts";
import { errorResponse } from "../tenant/errors.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { withTenantContext, type DbTx } from "../tenant/rls.ts";
import { loadLiveKitConfig } from "./config.ts";
import { checkRecordingRoom, toHttpHost } from "./recording-room.ts";
import { decideRecordingStart } from "./recording-policy.ts";
import { RECORDING_DEFAULTS } from "./recording-retention.ts";

/** Provisional notice text version stored with each consent (M65 §5). Revisão jurídica pendente. */
export const RECORDING_NOTICE_VERSION = "assembly-v1-provisional";

/**
 * Roles that may give consent in an assembly. PROVISIONAL, revogável por Julio (CEO decision, 2026-12-10). Token grants
 * for assembly come with the slice 7 work.
 */
const ASSEMBLY_CONSENT_ROLES = ["secretario_consejo", "copropietario", "residente", "admin_ph"] as const;

export const RECORDING_CONSENTED = "call.recording.consented.v1";
export const RECORDING_STARTED = "call.recording.started.v1";
for (const t of [RECORDING_CONSENTED, RECORDING_STARTED]) {
  if (!EVENT_TYPE_PATTERN.test(t)) throw new Error(`invalid event type ${t}`);
}

async function currentStreamVersion(tx: DbTx, streamId: string): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(eq(eventStore.streamId, streamId));
  return Number(row?.max ?? 0);
}

/** POST /v1/calls/recording/consent. The caller records that they saw the notice for this assembly room. */
export async function handleRecordingConsent(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalidBody" }, { status: 400 });
  }
  const check = checkRecordingRoom((body as { room?: unknown } | null)?.room, ctxOrErr.copropertyId);
  if (!check.ok) return Response.json({ error: check.error }, { status: 422 });
  if (!ctxOrErr.roles.some((r) => (ASSEMBLY_CONSENT_ROLES as readonly string[]).includes(r))) {
    return Response.json({ error: "forbiddenRole" }, { status: 403 });
  }

  const room = (body as { room: string }).room;
  const streamId = `call_recording:${room}`;
  // A conflicting append rolls the whole transaction back, so the retry re-runs it from the start.
  const outcome = await retryOnStreamConflict(() =>
    withTenantContext(
      { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
      async (tx) => {
        await tx
          .insert(recordingConsents)
          .values({
            copropertyId: ctxOrErr.copropertyId,
            room,
            userId: ctxOrErr.userId,
            noticeVersion: RECORDING_NOTICE_VERSION,
          })
          .onConflictDoNothing();
        await appendEvents(tx, {
          copropertyId: ctxOrErr.copropertyId,
          countryCode: "CO",
          streamId,
          expectedVersion: await currentStreamVersion(tx, streamId),
          events: [
            {
              type: RECORDING_CONSENTED,
              payload: { room, notice_version: RECORDING_NOTICE_VERSION },
              actorUserId: ctxOrErr.userId,
            },
          ],
        });
        return Response.json({ room, consented: true }, { status: 201 });
      },
    ),
  );
  if (!outcome.ok) return errorResponse("streamConflict");
  return outcome.value;
}

/** POST /v1/calls/recording/start. Only the secretary, only when every participant consented (decideRecordingStart). */
export async function handleRecordingStart(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalidBody" }, { status: 400 });
  }
  const check = checkRecordingRoom((body as { room?: unknown } | null)?.room, ctxOrErr.copropertyId);
  if (!check.ok) return Response.json({ error: check.error }, { status: 422 });
  const room = (body as { room: string }).room;

  const config = loadLiveKitConfig();
  if (!config) return Response.json({ error: "livekitNotConfigured" }, { status: 503 });

  // Participants come from the LiveKit server. Identities are the user ids minted in the join token.
  let participantUserIds: string[];
  try {
    const roomService = new RoomServiceClient(toHttpHost(config.url), config.apiKey, config.apiSecret);
    const participants = await roomService.listParticipants(room);
    participantUserIds = participants.map((p) => p.identity);
  } catch {
    return Response.json({ error: "roomNotActive" }, { status: 409 });
  }

  const egress = new EgressClient(toHttpHost(config.url), config.apiKey, config.apiSecret);
  const streamId = `call_recording:${room}`;
  // The egress starts at most once. A retried transaction reuses the id from the first attempt, so a retry never
  // starts a second recording. A holder object keeps the value visible after the retry loop.
  const started: { egressId?: string } = {};
  const outcome = await retryOnStreamConflict(() =>
    withTenantContext(
      { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
      async (tx: DbTx) => {
        const consented = await tx
          .select({ userId: recordingConsents.userId })
          .from(recordingConsents)
          .where(and(eq(recordingConsents.room, room), eq(recordingConsents.copropertyId, ctxOrErr.copropertyId)));
        const decision = decideRecordingStart({
          kind: "assembly",
          starterRoles: ctxOrErr.roles,
          participantUserIds,
          consentedUserIds: new Set(consented.map((c) => c.userId)),
        });
        if (!decision.allowed) return Response.json({ error: decision.reason }, { status: 403 });

        if (started.egressId === undefined) {
          try {
            const output = new EncodedFileOutput({
              fileType: EncodedFileType.MP4,
              filepath: `${ctxOrErr.copropertyId}/${check.resourceId}/${Date.now()}.mp4`,
            });
            const info = await egress.startRoomCompositeEgress(room, output);
            started.egressId = info.egressId;
          } catch {
            return Response.json({ error: "egressFailed" }, { status: 502 });
          }
        }

        await appendEvents(tx, {
          copropertyId: ctxOrErr.copropertyId,
          countryCode: "CO",
          streamId,
          expectedVersion: await currentStreamVersion(tx, streamId),
          events: [
            {
              type: RECORDING_STARTED,
              payload: {
                room,
                egress_id: started.egressId,
                participants: participantUserIds.length,
                retention: RECORDING_DEFAULTS.assembly?.retention ?? null,
                provisional: true,
              },
              actorUserId: ctxOrErr.userId,
            },
          ],
        });
        return Response.json({ room, egressId: started.egressId }, { status: 202 });
      },
    ),
  );
  if (!outcome.ok) {
    // The egress runs but its start event was rolled back. Stop it (best effort) so no recording goes unlogged.
    if (started.egressId !== undefined) {
      await egress.stopEgress(started.egressId).catch(() => undefined);
    }
    return errorResponse("streamConflict");
  }
  return outcome.value;
}
