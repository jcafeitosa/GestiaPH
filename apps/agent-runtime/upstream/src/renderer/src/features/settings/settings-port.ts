import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface SettingsPort {
  getAgentDefaults: GestiaPHDesktopApi["getAgentDefaults"];
  getAgentMemoryLimitPreference: GestiaPHDesktopApi["getAgentMemoryLimitPreference"];
  getAnalyticsPreference: GestiaPHDesktopApi["getAnalyticsPreference"];
  getAppBehaviorPreference: GestiaPHDesktopApi["getAppBehaviorPreference"];
  getApprovalAutomation: GestiaPHDesktopApi["getApprovalAutomation"];
  getBusyMessageModePreference: GestiaPHDesktopApi["getBusyMessageModePreference"];
  getExternalLinkPreference: GestiaPHDesktopApi["getExternalLinkPreference"];
  listExternalLinkBrowsers: GestiaPHDesktopApi["listExternalLinkBrowsers"];
  chooseExternalLinkApp: GestiaPHDesktopApi["chooseExternalLinkApp"];
  onExternalLinkFallback: GestiaPHDesktopApi["onExternalLinkFallback"];
  getRemoteNetworkRoute: GestiaPHDesktopApi["getRemoteNetworkRoute"];
  getRemoteSessionReusePreference: GestiaPHDesktopApi["getRemoteSessionReusePreference"];
  onAgentMemoryLimitPreference: GestiaPHDesktopApi["onAgentMemoryLimitPreference"];
  onAnalyticsPreference: GestiaPHDesktopApi["onAnalyticsPreference"];
  onApprovalAutomation: GestiaPHDesktopApi["onApprovalAutomation"];
  onOpenSettings: GestiaPHDesktopApi["onOpenSettings"];
  onOpenUpdateSettings: GestiaPHDesktopApi["onOpenUpdateSettings"];
  setAnalyticsPreference: GestiaPHDesktopApi["setAnalyticsPreference"];
  setAppBehaviorPreference: GestiaPHDesktopApi["setAppBehaviorPreference"];
  setExternalLinkPreference: GestiaPHDesktopApi["setExternalLinkPreference"];
  setRemoteNetworkRoute: GestiaPHDesktopApi["setRemoteNetworkRoute"];
  setRemoteSessionReusePreference: GestiaPHDesktopApi["setRemoteSessionReusePreference"];
  agent: Pick<
    GestiaPHDesktopApi["agent"],
    | "listAgents"
    | "listChannels"
    | "updateAgent"
    | "listAgentNotificationLevels"
    | "setAgentNotificationLevel"
    | "getNotificationRules"
    | "setNotificationDefaults"
    | "setNotificationException"
    | "removeNotificationException"
    | "onScopedEvent"
    | "onSyncChanged"
  >;
  dynamicIsland: Pick<
    GestiaPHDesktopApi["dynamicIsland"],
    "getBuiltInDisplayGeometry" | "getPreference" | "onPreference" | "setPreference" | "setXWayland"
  >;
  notifications: Pick<GestiaPHDesktopApi["notifications"], "getPreference" | "openSettings" | "setPreference" | "test">;
  update: Pick<GestiaPHDesktopApi["update"], "getPreference" | "onPreference" | "setPreference">;
}

export function settingsPort(): SettingsPort {
  return window.gestiaph;
}
