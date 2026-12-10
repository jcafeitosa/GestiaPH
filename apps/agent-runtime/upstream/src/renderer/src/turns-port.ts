import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface TurnsPort {
  agent: Pick<
    GestiaPHDesktopApi["agent"],
    | "cancelQueuedMessage"
    | "cancelWait"
    | "clearContext"
    | "compactContext"
    | "compactTaskContext"
    | "deleteHistory"
    | "interrupt"
    | "listActiveQueues"
    | "listQueue"
    | "listRoutines"
    | "listWaits"
    | "readMediaApproval"
    | "readPendingApproval"
    | "reorderQueue"
    | "respondToApproval"
    | "respondToBrowserTakeover"
    | "respondToCreditsHold"
    | "respondToMediaApproval"
    | "respondToPrompt"
    | "setCreditsAskMuted"
    | "steerQueuedMessage"
    | "updateQueuedMessage"
  >;
}

export function turnsPort(): TurnsPort {
  return window.gestiaph;
}
