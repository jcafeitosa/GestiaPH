// LiveKit room naming and role grants (ADR-028 §5, M65 §2). Pure functions: no I/O, no environment.
// A room name is derived here from validated ids only. The client never supplies a room name.

export const ROOM_KINDS = ["intercom", "assembly", "support", "on_call", "walkie", "broadcast"] as const;
export type RoomKind = (typeof ROOM_KINDS)[number];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRoomKind(value: unknown): value is RoomKind {
  return typeof value === "string" && (ROOM_KINDS as readonly string[]).includes(value);
}

/** `gp:<coproperty_id>:<kind>:<resource_id>`. Both ids must be UUIDs, so no separator can be injected. */
export function buildRoomName(input: { copropertyId: string; kind: RoomKind; resourceId: string }): string {
  if (!UUID_RE.test(input.copropertyId)) throw new RangeError("copropertyId must be a UUID");
  if (!UUID_RE.test(input.resourceId)) throw new RangeError("resourceId must be a UUID");
  return `gp:${input.copropertyId.toLowerCase()}:${input.kind}:${input.resourceId.toLowerCase()}`;
}

export type RoomGrant = {
  canPublish: boolean;
  canSubscribe: boolean;
  canPublishData: boolean;
  roomAdmin: boolean;
};

/**
 * Minimum grant per copropiedad role for a room kind. A role absent from the map gets no grant.
 * `intercom`: caller side (portería, staff, admin_ph) and callee side (residente, copropietario). The callee
 * path needs an active unit membership, which the handler checks; the grant alone does not open a room.
 * Other kinds stay unassigned until M10/M46 and M5 decide their rules (M65 §8, D-LK-3).
 */
const INTERCOM_CALLER: RoomGrant = { canPublish: true, canSubscribe: true, canPublishData: false, roomAdmin: false };
/** Callee side: the resident answers and talks. The handler also requires an active unit membership (M65 §2). */
const INTERCOM_CALLEE: RoomGrant = { canPublish: true, canSubscribe: true, canPublishData: false, roomAdmin: false };

/** Walkie channels are staff only (M65 §8b): publish and subscribe, data for presence. Residents get no grant. */
const WALKIE_STAFF: RoomGrant = { canPublish: true, canSubscribe: true, canPublishData: true, roomAdmin: false };

/**
 * Emergency broadcast (M65 slice 10): one room per copropiedad that overrides the walkie channels. Only portería and
 * seguridad may publish; the rest of the staff listen. Residents get no grant.
 */
const BROADCAST_SENDER: RoomGrant = { canPublish: true, canSubscribe: true, canPublishData: true, roomAdmin: false };
const BROADCAST_LISTENER: RoomGrant = {
  canPublish: false,
  canSubscribe: true,
  canPublishData: false,
  roomAdmin: false,
};

/*
 * Assembly media grants (M65 slice 7, PROVISIONAL, revogável por Julio). These only shape the LiveKit room. Voting,
 * quorum and acta rules are M10 and stay `[PENDENTE-ASESOR]` / D-3 there. A moderator can mute others (roomAdmin).
 */
/** Presiding officers (presidente, secretario) run the room: speak, hand-raise data, and moderate. */
const ASSEMBLY_MODERATOR: RoomGrant = { canPublish: true, canSubscribe: true, canPublishData: true, roomAdmin: true };
/** Council members who speak in the room (consejero, tesorero). No moderation. */
const ASSEMBLY_SPEAKER: RoomGrant = { canPublish: true, canSubscribe: true, canPublishData: true, roomAdmin: false };
/** Owners and residents listen and raise a hand through data; they cannot publish media until a moderator allows it. */
const ASSEMBLY_ATTENDEE: RoomGrant = { canPublish: false, canSubscribe: true, canPublishData: true, roomAdmin: false };
/** Listen only: admin_ph (no vote, no delegation per M10) and revisor_fiscal. */
const ASSEMBLY_LISTENER: RoomGrant = { canPublish: false, canSubscribe: true, canPublishData: false, roomAdmin: false };

const GRANTS: Partial<Record<RoomKind, Partial<Record<string, RoomGrant>>>> = {
  walkie: {
    porteria: WALKIE_STAFF,
    staff: WALKIE_STAFF,
    admin_ph: WALKIE_STAFF,
  },
  assembly: {
    presidente_consejo: ASSEMBLY_MODERATOR,
    secretario_consejo: ASSEMBLY_MODERATOR,
    consejero: ASSEMBLY_SPEAKER,
    tesorero_consejo: ASSEMBLY_SPEAKER,
    copropietario: ASSEMBLY_ATTENDEE,
    residente: ASSEMBLY_ATTENDEE,
    admin_ph: ASSEMBLY_LISTENER,
    revisor_fiscal: ASSEMBLY_LISTENER,
  },
  broadcast: {
    porteria: BROADCAST_SENDER,
    supervisor_seguridad: BROADCAST_SENDER,
    staff: BROADCAST_LISTENER,
    admin_ph: BROADCAST_LISTENER,
  },
  intercom: {
    porteria: INTERCOM_CALLER,
    staff: INTERCOM_CALLER,
    admin_ph: INTERCOM_CALLER,
    residente: INTERCOM_CALLEE,
    copropietario: INTERCOM_CALLEE,
  },
};

export function grantFor(kind: RoomKind, roles: readonly string[]): RoomGrant | null {
  const table = GRANTS[kind];
  if (!table) return null;
  // Most permissive grant among the caller's roles. Each field is OR-ed, so roomAdmin needs an explicit role.
  let result: RoomGrant | null = null;
  for (const role of roles) {
    const g = table[role];
    if (!g) continue;
    result = result
      ? {
          canPublish: result.canPublish || g.canPublish,
          canSubscribe: result.canSubscribe || g.canSubscribe,
          canPublishData: result.canPublishData || g.canPublishData,
          roomAdmin: result.roomAdmin || g.roomAdmin,
        }
      : { ...g };
  }
  return result;
}

/** Inverse of buildRoomName. Returns null for any name that is not exactly one of ours (webhooks, M65 §5). */
export function parseRoomName(room: string): { copropertyId: string; kind: RoomKind; resourceId: string } | null {
  const parts = room.split(":");
  if (parts.length !== 4 || parts[0] !== "gp") return null;
  const [, copropertyId, kind, resourceId] = parts as [string, string, string, string];
  if (!UUID_RE.test(copropertyId) || !UUID_RE.test(resourceId) || !isRoomKind(kind)) return null;
  return { copropertyId: copropertyId.toLowerCase(), kind, resourceId: resourceId.toLowerCase() };
}
