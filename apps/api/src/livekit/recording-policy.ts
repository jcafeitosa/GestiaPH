// Recording policy for assembly rooms (M65 §5 slice 4, G-LK-REC). Pure decisions, no I/O.
// Retention and evidentiary value stay [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]; this module only gates who
// may start a recording and whether every participant consented first.
import { Role } from "../auth/roles.ts";
import type { RoomKind } from "./rooms.ts";

/** Only the consejo secretary starts or stops an assembly recording (M46 §1, M65 §3 G-LK-REC). */
export const RECORDING_STARTERS: readonly string[] = [Role.SECRETARIO_CONSEJO];

export type RecordingDecision =
  | { allowed: true }
  | { allowed: false; reason: "kind_not_recordable" | "role_not_allowed" | "consent_missing" };

/**
 * Decides whether an egress may start for a room. Only `assembly` rooms are recordable in this slice; every other kind
 * is refused. The starter must hold the secretary role in the room's coproperty, and every current participant must
 * have a recorded consent with the notice shown before the recording started.
 */
export function decideRecordingStart(input: {
  kind: RoomKind;
  starterRoles: readonly string[];
  participantUserIds: readonly string[];
  consentedUserIds: ReadonlySet<string>;
}): RecordingDecision {
  if (input.kind !== "assembly") return { allowed: false, reason: "kind_not_recordable" };
  if (!input.starterRoles.some((r) => RECORDING_STARTERS.includes(r))) {
    return { allowed: false, reason: "role_not_allowed" };
  }
  const missing = input.participantUserIds.some((id) => !input.consentedUserIds.has(id));
  if (missing) return { allowed: false, reason: "consent_missing" };
  return { allowed: true };
}
