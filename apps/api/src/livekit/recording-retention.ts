// Recording defaults and retention per room kind (M65 §5, G-LK-REC).
// Source: docs/archive/2026-12/programa/resolucoes-juridicas-livekit-2026-12-10 (RESOLVIDO-PROVISÓRIO, revisão jurídica pendente).
// Every value here is a provisional default, not legal advice. Each one can be changed by env override.
import type { RoomKind } from "./rooms.ts";

export type RetentionRule =
  | { mode: "days"; days: number }
  | { mode: "until_acta_signed"; maxDays: number };

export type RecordingDefaults = {
  /** Off unless the coproperty enables it. Assemblies are recorded only on explicit action (see recording-policy). */
  enabledByDefault: boolean;
  requiresPriorConsent: boolean;
  requiresAudibleNotice: boolean;
  requiresVisibleIndicator: boolean;
  requiresIntegrityHash: boolean;
  retention: RetentionRule;
  /** Always true in this slice: the values are provisional until the legal review. */
  provisional: true;
};

export const RECORDING_DEFAULTS: Partial<Record<RoomKind, RecordingDefaults>> = {
  assembly: {
    enabledByDefault: false,
    requiresPriorConsent: true,
    requiresAudibleNotice: false,
    requiresVisibleIndicator: true,
    requiresIntegrityHash: true,
    retention: { mode: "until_acta_signed", maxDays: 365 },
    provisional: true,
  },
  intercom: {
    enabledByDefault: false,
    // CISO P1: no audio is recorded without each participant's recorded consent, intercom included. The audible
    // notice stays as an extra, it does not replace consent.
    requiresPriorConsent: true,
    requiresAudibleNotice: true,
    requiresVisibleIndicator: false,
    requiresIntegrityHash: true,
    retention: { mode: "days", days: 30 },
    provisional: true,
  },
  // Walkie-talkie channels (M65 slice 10). Same rule as the intercom: off by default, prior consent plus user notice, 30 days.
  // The kind is not in ROOM_KINDS yet; the entry is here so the rule lives with the other defaults.
};

export type RetentionEnvSource = Partial<Record<"LIVEKIT_RETENTION_DAYS_INTERCOM" | "LIVEKIT_RETENTION_DAYS_ASSEMBLY_MAX", string | undefined>>;

const MAX_DAYS = 365;

/**
 * Applies env overrides on top of the provisional defaults. Values must be whole days between 1 and 365, so no
 * override can keep a recording longer than the 1-year ceiling in the provisional rule.
 */
export function loadRetentionDefaults(source: RetentionEnvSource = {}): Partial<Record<RoomKind, RecordingDefaults>> {
  const out: Partial<Record<RoomKind, RecordingDefaults>> = structuredClone(RECORDING_DEFAULTS);
  const intercomDays = source.LIVEKIT_RETENTION_DAYS_INTERCOM;
  if (intercomDays !== undefined && intercomDays !== "") {
    const days = Number(intercomDays);
    if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
      throw new RangeError(`LIVEKIT_RETENTION_DAYS_INTERCOM must be an integer between 1 and ${MAX_DAYS}`);
    }
    out.intercom = { ...out.intercom!, retention: { mode: "days", days } };
  }
  const assemblyMax = source.LIVEKIT_RETENTION_DAYS_ASSEMBLY_MAX;
  if (assemblyMax !== undefined && assemblyMax !== "") {
    const maxDays = Number(assemblyMax);
    if (!Number.isInteger(maxDays) || maxDays < 1 || maxDays > MAX_DAYS) {
      throw new RangeError(`LIVEKIT_RETENTION_DAYS_ASSEMBLY_MAX must be an integer between 1 and ${MAX_DAYS}`);
    }
    out.assembly = { ...out.assembly!, retention: { mode: "until_acta_signed", maxDays } };
  }
  return out;
}

/**
 * Consent gate for any recording, whatever the kind. Fail safe: a kind with no entry (or a future kind) still requires
 * prior consent, so enabling recording for a new room kind can never skip the recording_consent check.
 */
export function recordingRequiresConsent(kind: RoomKind): boolean {
  return RECORDING_DEFAULTS[kind]?.requiresPriorConsent ?? true;
}
