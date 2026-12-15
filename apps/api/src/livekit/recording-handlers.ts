// Recording routes (M65 §5 slice 4, G-LK-REC): consent per participant, then the egress start only through
// decideRecordingStart. Every write runs in a tenant transaction and is appended to the event store.
import { EgressClient, EncodedFileOutput, EncodedFileType, RoomServiceClient } from "livekit-server-sdk";
import { and, eq } from "drizzle-orm";
import { recordingConsents } from "../db/schema.ts";
import { appendEventsAtCurrentVersion, EVENT_TYPE_PATTERN } from "../events/event-store.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { withTenantContext, type DbTx } from "../tenant/rls.ts";
import { LIVEKIT_CLIENT_OPTIONS, loadLiveKitConfig } from "./config.ts";
import { buildRecordingS3Upload, loadRecordingS3Config } from "./recording-storage.ts";
import { checkRecordingRoom, toHttpHost } from "./recording-room.ts";
import { RECORDING_STARTERS, decideRecordingStart } from "./recording-policy.ts";
import { RECORDING_DEFAULTS } from "./recording-retention.ts";
import { copropertyCountryCode } from "../tenant/country.ts";
import { env as runtimeEnv } from "../env.ts";

const INVALID_BODY = { error: "invalid_body", message: "El cuerpo de la solicitud no es válido." } as const;
const FORBIDDEN_ROLE = { error: "forbidden_role", message: "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto." } as const;

/** Messages for the reasons decideRecordingStart can deny a start (the reason is the error code). */
const RECORDING_DENIED_MESSAGES: Record<"kind_not_recordable" | "role_not_allowed" | "consent_missing", string> = {
  kind_not_recordable: "Solo las asambleas se pueden grabar.",
  role_not_allowed: "Tu rol no puede iniciar la grabación.",
  consent_missing: "Todos los participantes deben aceptar la grabación antes de iniciarla.",
};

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

/** POST /v1/calls/recording/consent. The caller records that they saw the notice for this assembly room. */
export async function handleRecordingConsent(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(INVALID_BODY, { status: 400 });
  }
  // Role gate first: a disallowed role gets 403 even for an invalid room.
  if (!ctxOrErr.roles.some((r) => (ASSEMBLY_CONSENT_ROLES as readonly string[]).includes(r))) {
    return Response.json(FORBIDDEN_ROLE, { status: 403 });
  }
  const check = checkRecordingRoom((body as { room?: unknown } | null)?.room, ctxOrErr.copropertyId);
  if (!check.ok) return Response.json({ error: check.error, message: check.message }, { status: 422 });

  const room = (body as { room: string }).room;
  const streamId = `call_recording:${room}`;
  return withTenantContext(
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
      await appendEventsAtCurrentVersion(tx, {
        copropertyId: ctxOrErr.copropertyId,
        countryCode: await copropertyCountryCode(tx, ctxOrErr.copropertyId),
        streamId,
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
  );
}

/** POST /v1/calls/recording/start. Only the secretary, only when every participant consented (decideRecordingStart). */
export async function handleRecordingStart(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(INVALID_BODY, { status: 400 });
  }
  // Role gate first: only the secretary may start, and a disallowed role gets 403 before the room
  // validation (422), the LiveKit lookup and its 409. With no participants the consent check in
  // decideRecordingStart cannot deny, so a denial here is always role_not_allowed.
  const roleDecision = decideRecordingStart({
    kind: "assembly",
    starterRoles: ctxOrErr.roles,
    participantUserIds: [],
    consentedUserIds: new Set(),
  });
  if (!roleDecision.allowed) {
    return Response.json({ error: roleDecision.reason, message: RECORDING_DENIED_MESSAGES[roleDecision.reason] }, { status: 403 });
  }
  const check = checkRecordingRoom((body as { room?: unknown } | null)?.room, ctxOrErr.copropertyId);
  if (!check.ok) return Response.json({ error: check.error, message: check.message }, { status: 422 });
  // Starter role first: it needs no LiveKit or storage, so a non-starter never reaches their configuration checks.
  if (!ctxOrErr.roles.some((r) => RECORDING_STARTERS.includes(r))) {
    return Response.json({ error: "role_not_allowed", message: RECORDING_DENIED_MESSAGES.role_not_allowed }, { status: 403 });
  }
  const room = (body as { room: string }).room;

  const config = loadLiveKitConfig();
  if (!config) {
    return Response.json(
      { error: "livekit_not_configured", message: "El servicio de llamadas no está configurado." },
      { status: 503 },
    );
  }
  const storage = loadRecordingS3Config(runtimeEnv.RECORDING_S3);
  if (!storage) {
    return Response.json(
      { error: "recording_storage_not_configured", message: "El almacenamiento de grabaciones no está configurado." },
      { status: 503 },
    );
  }

  // Participants come from the LiveKit server. Identities are the user ids minted in the join token.
  let participantUserIds: string[];
  try {
    const roomService = new RoomServiceClient(toHttpHost(config.serverUrl), config.apiKey, config.apiSecret, LIVEKIT_CLIENT_OPTIONS);
    const participants = await roomService.listParticipants(room);
    participantUserIds = participants.map((p) => p.identity);
  } catch {
    return Response.json(
      { error: "room_not_active", message: "La sala no está activa. Inicia la llamada antes de grabar." },
      { status: 409 },
    );
  }

  const streamId = `call_recording:${room}`;
  return withTenantContext(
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
      if (!decision.allowed) {
        return Response.json({ error: decision.reason, message: RECORDING_DENIED_MESSAGES[decision.reason] }, { status: 403 });
      }

      const egress = new EgressClient(toHttpHost(config.serverUrl), config.apiKey, config.apiSecret, LIVEKIT_CLIENT_OPTIONS);
      let egressId: string;
      try {
        const output = new EncodedFileOutput({
          fileType: EncodedFileType.MP4,
          filepath: `${ctxOrErr.copropertyId}/${check.resourceId}/${Date.now()}.mp4`,
          output: { case: "s3", value: buildRecordingS3Upload(storage) },
        });
        const info = await egress.startRoomCompositeEgress(room, output);
        egressId = info.egressId;
      } catch {
        return Response.json(
          { error: "egress_failed", message: "No pudimos iniciar la grabación. Intenta de nuevo en unos minutos." },
          { status: 502 },
        );
      }

      await appendEventsAtCurrentVersion(tx, {
        copropertyId: ctxOrErr.copropertyId,
        countryCode: await copropertyCountryCode(tx, ctxOrErr.copropertyId),
        streamId,
        events: [
          {
            type: RECORDING_STARTED,
            payload: {
              room,
              egress_id: egressId,
              participants: participantUserIds.length,
              retention: RECORDING_DEFAULTS.assembly?.retention ?? null,
              provisional: true,
            },
            actorUserId: ctxOrErr.userId,
          },
        ],
      });
      return Response.json({ room, egressId }, { status: 202 });
    },
  );
}
