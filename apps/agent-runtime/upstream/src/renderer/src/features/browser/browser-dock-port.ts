import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface BrowserDockPort {
  agent: Pick<GestiaPHDesktopApi["agent"], "respondToBrowserSecret">;
  browserDock: Pick<
    GestiaPHDesktopApi["browserDock"],
    "getPresentation" | "onPresentation" | "performAction" | "setFrame"
  >;
}

export function browserDockPort(): BrowserDockPort {
  return window.gestiaph;
}
