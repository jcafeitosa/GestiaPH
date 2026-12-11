// Pure checks for recording requests (M65 §5 slice 4, G-LK-REC). No I/O.
import { isUuidV4 } from "../tenant/auth-dev.ts";
import { parseRoomName } from "./rooms.ts";

const INVALID_ROOM = { ok: false, error: "invalid_room", message: "La sala no es válida." } as const;

export type RecordingRoomCheck =
  | { ok: true; resourceId: string }
  | { ok: false; error: "invalid_room" | "kind_not_recordable" | "room_other_coproperty"; message: string };

/** Accepts only a well-formed assembly room that belongs to the caller's coproperty. */
export function checkRecordingRoom(room: unknown, copropertyId: string): RecordingRoomCheck {
  if (typeof room !== "string") return INVALID_ROOM;
  const parsed = parseRoomName(room);
  if (!parsed) return INVALID_ROOM;
  if (parsed.kind !== "assembly") {
    return { ok: false, error: "kind_not_recordable", message: "Solo las asambleas se pueden grabar." };
  }
  if (parsed.copropertyId !== copropertyId) {
    return { ok: false, error: "room_other_coproperty", message: "La sala pertenece a otra copropiedad." };
  }
  if (!isUuidV4(parsed.resourceId)) return INVALID_ROOM;
  return { ok: true, resourceId: parsed.resourceId };
}

/** LiveKit server SDK clients take an http(s) host, while LIVEKIT_URL is ws(s). */
export function toHttpHost(url: string): string {
  return url.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
}
