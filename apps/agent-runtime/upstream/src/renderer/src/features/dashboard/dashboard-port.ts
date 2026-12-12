import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface DashboardPort {
  storage: Pick<GestiaPHDesktopApi["storage"], "getDashboard" | "changeDashboard">;
  onDashboardChanged: (serverId: string, listener: (cards: number) => void) => () => void;
}

export function dashboardPort(): DashboardPort {
  const api = window.gestiaph;
  return {
    storage: api.storage,
    onDashboardChanged: (serverId, listener) =>
      api.agent.onScopedEvent((scoped) => {
        if (scoped.serverId === serverId && scoped.event.type === "dashboard-changed") listener(scoped.event.cards);
      }),
  };
}
