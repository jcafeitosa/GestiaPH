import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface UsagePort {
  agent: Pick<GestiaPHDesktopApi["agent"], "getHostAnalytics" | "listAgents" | "onScopedEvent">;
  servers: Pick<GestiaPHDesktopApi["servers"], "onEvent">;
}

export function usagePort(): UsagePort {
  return window.gestiaph;
}
