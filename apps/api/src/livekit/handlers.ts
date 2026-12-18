// POST /v1/calls/token (ADR-028 §4, M65 §2). Slice 1b: intercom caller side (portería) with a unit check under RLS,
// and every issuance appended to the event store in the same transaction.
import { and, eq, sql } from "drizzle-orm";
import { persons, unitMemberships, units } from "../db/schema.ts";
import { appendEventsAtCurrentVersion, EVENT_TYPE_PATTERN } from "../events/event-store.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { isUuidV4 } from "../tenant/auth-dev.ts";
import { withTenantContext, type DbTx } from "../tenant/rls.ts";
import { loadLiveKitConfig } from "./config.ts";
import { buildRoomName, grantFor, isRoomKind, type RoomKind } from "./rooms.ts";
import { mintJoinToken, MAX_TOKEN_TTL_SECONDS } from "./tokens.ts";
import { walkieChannels } from "../db/schema.ts";
import { assemblyExists, decideAssemblyAdmission, hasAnyActiveUnitMembership } from "./assembly-access.ts";
import { copropertyCountryCode } from "../tenant/country.ts";
import { decideWalkieAdmission } from "./walkie-channel-rules.ts";
import { isWalkieChannelMember } from "./walkie-members.ts";

const INVALID_BODY_MESSAGE = "El cuerpo de la solicitud no es válido.";
const FORBIDDEN_ROLE_MESSAGE = "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto.";
const UNIT_NOT_FOUND_MESSAGE = "La unidad no existe en esta copropiedad.";

/** Roles that may start an intercom call from the portería side. Everyone else joins as a callee. */
const CALLER_ROLES = ["porteria", "staff", "admin_ph"] as const;

/**
 * Callee check (M65 §2): the caller's user must be the person of an active unit membership of this unit.
 * The person link is set on invitation acceptance (same verified email). RLS scopes every table here.
 */
export async function hasActiveUnitMembership(tx: DbTx, unitId: string, userId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: unitMemberships.id })
    .from(unitMemberships)
    .innerJoin(
      persons,
      and(eq(persons.id, unitMemberships.personId), eq(persons.copropertyId, unitMemberships.copropertyId)),
    )
    .where(
      and(
        eq(unitMemberships.unitId, unitId),
        eq(persons.userId, userId),
        sql`${unitMemberships.validFrom} <= current_date`,
        sql`(${unitMemberships.validTo} is null or ${unitMemberships.validTo} >= current_date)`,
      ),
    )
    .limit(1);
  return row !== undefined;
}

/** Kinds that the endpoint may mint in this slice. Other kinds wait for their module rules (M65 §8). */
const ENABLED_KINDS: readonly RoomKind[] = ["intercom", "walkie", "assembly", "broadcast"];

/** Event type for a minted join token (ADR-020 envelope, `<contexto>.<agregado>.<fato>.v<n>`). */
export const CALL_TOKEN_ISSUED = "call.token.issued.v1";
if (!EVENT_TYPE_PATTERN.test(CALL_TOKEN_ISSUED)) throw new Error("invalid CALL_TOKEN_ISSUED event type");

/**
 * Looks the unit up under the current tenant scope. RLS (unit_tenant_isolation) hides rows of other
 * coproperties, so a unit id from another tenant returns null, indistinguishable from a missing one.
 */
export async function findCallUnit(tx: DbTx, unitId: string): Promise<{ id: string; countryCode: string } | null> {
  const [row] = await tx
    .select({ id: units.id, countryCode: units.countryCode })
    .from(units)
    .where(eq(units.id, unitId))
    .limit(1);
  return row ?? null;
}

export async function handleMintCallToken(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_body", message: INVALID_BODY_MESSAGE }, { status: 400 });
  }
  // Role gate first: a role with no grant in any enabled kind gets 403 even when the room kind or
  // resource id is invalid. The per-kind grant below still decides for roles granted in some kind.
  if (!ENABLED_KINDS.some((k) => grantFor(k, ctxOrErr.roles) !== null)) {
    return Response.json({ error: "forbidden_role", message: FORBIDDEN_ROLE_MESSAGE }, { status: 403 });
  }
  const { kind, resourceId } = (body ?? {}) as { kind?: unknown; resourceId?: unknown };
  if (!isRoomKind(kind) || !ENABLED_KINDS.includes(kind)) {
    return Response.json(
      { error: "room_kind_not_enabled", message: "Este tipo de sala no está habilitado." },
      { status: 422 },
    );
  }
  if (typeof resourceId !== "string" || !isUuidV4(resourceId)) {
    return Response.json(
      { error: "invalid_resource_id", message: "El identificador del recurso no es válido." },
      { status: 422 },
    );
  }

  const grant = grantFor(kind, ctxOrErr.roles);
  if (!grant) return Response.json({ error: "forbidden_role", message: FORBIDDEN_ROLE_MESSAGE }, { status: 403 });

  const config = loadLiveKitConfig();
  if (!config) {
    return Response.json(
      { error: "livekit_not_configured", message: "El servicio de llamadas no está configurado." },
      { status: 503 },
    );
  }

  return withTenantContext(
    { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
    async (tx) => {
      // Walkie channels are fixed ids, so no unit lookup. The grant above already limits them to staff roles.
      let roomResourceId: string;
      let countryCode: string;
      if (kind === "assembly") {
        // The assembly must exist under this coproperty and the caller must be entitled to attend it (see
        // assembly-access.ts; since M10-1 the check reads the assembly table under RLS). Same 404 either way.
        const admission = decideAssemblyAdmission({
          assemblyExists: await assemblyExists(tx, resourceId.toLowerCase()),
          roles: ctxOrErr.roles,
          hasActiveUnitMembership: await hasAnyActiveUnitMembership(tx, ctxOrErr.userId),
        });
        if (!admission.ok) {
          const message =
            admission.error === "assembly_not_found"
              ? "La asamblea no existe en esta copropiedad."
              : "No tienes una unidad activa en este conjunto.";
          return Response.json({ error: admission.error, message }, { status: admission.status });
        }
        roomResourceId = resourceId.toLowerCase();
        countryCode = await copropertyCountryCode(tx, ctxOrErr.copropertyId);
      } else if (kind === "broadcast") {
        // One broadcast room per coproperty: its resource id is the coproperty id itself, so no lookup is needed.
        if (resourceId.toLowerCase() !== ctxOrErr.copropertyId.toLowerCase()) {
          return Response.json(
            { error: "invalid_resource_id", message: "El identificador del recurso no es válido." },
            { status: 422 },
          );
        }
        roomResourceId = ctxOrErr.copropertyId.toLowerCase();
        countryCode = await copropertyCountryCode(tx, ctxOrErr.copropertyId);
      } else if (kind === "walkie") {
        // The channel is a row of this coproperty (RLS): another coproperty's channel id resolves to nothing.
        const [channel] = await tx
          .select({ id: walkieChannels.id })
          .from(walkieChannels)
          .where(eq(walkieChannels.id, resourceId.toLowerCase()))
          .limit(1);
        // Membership (slice 10): a staff user joins only the channels they belong to; admin_ph joins any.
        const admission = decideWalkieAdmission({
          channelExists: channel !== undefined,
          roles: ctxOrErr.roles,
          isMember: channel ? await isWalkieChannelMember(tx, channel.id, ctxOrErr.userId) : false,
        });
        if (!admission.ok) {
          const message =
            admission.error === "channel_not_found"
              ? "El canal no existe en esta copropiedad."
              : "No eres miembro de este canal. Pide al administrador que te agregue.";
          return Response.json({ error: admission.error, message }, { status: admission.status });
        }
        if (!channel) return Response.json({ error: "channel_not_found", message: "El canal no existe en esta copropiedad." }, { status: 404 });
        roomResourceId = channel.id;
        countryCode = await copropertyCountryCode(tx, ctxOrErr.copropertyId);
      } else {
        const unit = await findCallUnit(tx, resourceId);
        if (!unit) return Response.json({ error: "unit_not_found", message: UNIT_NOT_FOUND_MESSAGE }, { status: 404 });
        const isCaller = ctxOrErr.roles.some((r) => (CALLER_ROLES as readonly string[]).includes(r));
        if (!isCaller && !(await hasActiveUnitMembership(tx, unit.id, ctxOrErr.userId))) {
          // Same answer as an unknown unit: a resident learns nothing about units they do not live in.
          return Response.json({ error: "unit_not_found", message: UNIT_NOT_FOUND_MESSAGE }, { status: 404 });
        }
        roomResourceId = unit.id;
        countryCode = unit.countryCode;
      }

      const room = buildRoomName({ copropertyId: ctxOrErr.copropertyId, kind, resourceId: roomResourceId });
      // RF-173 P2-4: one stream per room and day (UTC), not per user. A per-user stream grows without bound
      // (one event per token ever issued), while a room-day stream stays small and its max(stream_version)
      // read remains index-only. Concurrent issuances to the same room-day retry in place (see
      // appendEventsAtCurrentVersion); the actor still identifies the caller in every event.
      const streamId = `call_token:${room}:${new Date().toISOString().slice(0, 10)}`;
      await appendEventsAtCurrentVersion(tx, {
        copropertyId: ctxOrErr.copropertyId,
        countryCode,
        streamId,
        events: [
          {
            type: CALL_TOKEN_ISSUED,
            payload: { kind, resource_id: roomResourceId, room },
            actorUserId: ctxOrErr.userId,
          },
        ],
      });

      const token = await mintJoinToken(config, { identity: ctxOrErr.userId, room, grant });
      return Response.json({ url: config.url, room, token, expiresInSeconds: MAX_TOKEN_TTL_SECONDS });
    },
  );
}
