import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface SidebarPort {
  agent: Pick<
    GestiaPHDesktopApi["agent"],
    "getSidebarLayout" | "mutateSidebarLayout" | "getSidebarPins" | "setSidebarPins" | "seedSidebarPins"
  >;
  storage: Pick<GestiaPHDesktopApi["storage"], "getDisk" | "getMachineMetrics">;
  hostAdmin: Pick<GestiaPHDesktopApi["hostAdmin"], "getMachineAlerts">;
}

export type SidebarCardsPort = Pick<SidebarPort, "storage" | "hostAdmin">;

export function sidebarPort(): SidebarPort {
  return window.gestiaph;
}
