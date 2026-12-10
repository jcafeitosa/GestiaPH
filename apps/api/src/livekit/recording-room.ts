// Pure checks for recording requests (M65 §5 slice 4, G-LK-REC). No I/O.
import { isUuidV4 } from "../tenant/auth-dev.ts";
import { parseRoomName } from "./rooms.ts";

export type RecordingRoomCheck =
  | { ok: true; resourceId: string }
  | { ok: false; error: "invalidRoom" | "kindNotRecordable" | "roomOtherCoproperty" };

/** Accepts only a well-formed assembly room that belongs to the caller's coproperty. */
export function checkRecordingRoom(room: unknown, copropertyId: string): RecordingRoomCheck {
  if (typeof room !== "string") return { ok: false, error: "invalidRoom" };
  const parsed = parseRoomName(room);
  if (!parsed) return { ok: false, error: "invalidRoom" };
  if (parsed.kind !== "assembly") return { ok: false, error: "kindNotRecordable" };
  if (parsed.copropertyId !== copropertyId) return { ok: false, error: "roomOtherCoproperty" };
  if (!isUuidV4(parsed.resourceId)) return { ok: false, error: "invalidRoom" };
  return { ok: true, resourceId: parsed.resourceId };
}

/** LiveKit server SDK clients take an http(s) host, while LIVEKIT_URL is ws(s). */
export function toHttpHost(url: string): string {
  return url.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
}
