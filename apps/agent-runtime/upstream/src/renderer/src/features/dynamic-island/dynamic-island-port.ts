import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface DynamicIslandPort {
  agent: Pick<GestiaPHDesktopApi["agent"], "acknowledgeFailedTurn" | "onScopedEvent">;
  dynamicIsland: Pick<
    GestiaPHDesktopApi["dynamicIsland"],
    | "getPreference"
    | "getPresentation"
    | "onAction"
    | "onGeometry"
    | "onPreference"
    | "onPresentation"
    | "onPublishWake"
    | "performAction"
    | "performHaptic"
    | "publishPresentation"
    | "requestPublishWake"
    | "setInteractive"
    | "setInputRegion"
  >;
}

export function dynamicIslandPort(): DynamicIslandPort {
  return window.gestiaph;
}
