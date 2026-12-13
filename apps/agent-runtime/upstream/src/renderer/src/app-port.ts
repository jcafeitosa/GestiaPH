import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";
import type { CompanySignInCalls } from "./features/servers/ServerCompanySignInSection";

export interface AppPort {
  getAppInfo: GestiaPHDesktopApi["getAppInfo"];
  getAppAppearancePreference: GestiaPHDesktopApi["getAppAppearancePreference"];
  getAppInterfaceSizePreference: GestiaPHDesktopApi["getAppInterfaceSizePreference"];
  getAppLanguagePreference: GestiaPHDesktopApi["getAppLanguagePreference"];
  getAppLogoColorPreference: GestiaPHDesktopApi["getAppLogoColorPreference"];
  listInstalledFonts: GestiaPHDesktopApi["listInstalledFonts"];
  onAppAppearancePreference: GestiaPHDesktopApi["onAppAppearancePreference"];
  onAppInterfaceSizePreference: GestiaPHDesktopApi["onAppInterfaceSizePreference"];
  onAppLanguagePreference: GestiaPHDesktopApi["onAppLanguagePreference"];
  onAppLogoColorPreference: GestiaPHDesktopApi["onAppLogoColorPreference"];
  openExternal: GestiaPHDesktopApi["openExternal"];
  getSentMessageStats: GestiaPHDesktopApi["getSentMessageStats"];
  reportRendererTiming: GestiaPHDesktopApi["reportRendererTiming"];
  openUrl: GestiaPHDesktopApi["openUrl"];
  openChatWindow: GestiaPHDesktopApi["openChatWindow"];
  openEmailWindow: GestiaPHDesktopApi["openEmailWindow"];
  openDashboardWindow: GestiaPHDesktopApi["openDashboardWindow"];
  getChatWindows: GestiaPHDesktopApi["getChatWindows"];
  onChatWindows: GestiaPHDesktopApi["onChatWindows"];
  onQuitShortcutHint: GestiaPHDesktopApi["onQuitShortcutHint"];
  setAppAppearancePreference: GestiaPHDesktopApi["setAppAppearancePreference"];
  setAppInterfaceSizePreference: GestiaPHDesktopApi["setAppInterfaceSizePreference"];
  setAppLanguagePreference: GestiaPHDesktopApi["setAppLanguagePreference"];
  setAppLogoColorPreference: GestiaPHDesktopApi["setAppLogoColorPreference"];
  agent: Pick<
    GestiaPHDesktopApi["agent"],
    | "readConversationPage"
    | "searchConversationMessages"
    | "searchConversationFiles"
    | "listRoutines"
    | "listAgents"
    | "onScopedEvent"
  >;
  agentTemplates: Pick<GestiaPHDesktopApi["agentTemplates"], "onOpenLink" | "takePendingLink">;
  acpRegistry: GestiaPHDesktopApi["acpRegistry"];
  hostedSites: GestiaPHDesktopApi["hostedSites"];
  billing: GestiaPHDesktopApi["billing"];
  credits: GestiaPHDesktopApi["credits"];
  referral: GestiaPHDesktopApi["referral"];
  license: GestiaPHDesktopApi["license"];
  auth: CompanySignInCalls &
    Pick<
      GestiaPHDesktopApi["auth"],
      | "listOwnerTransfers"
      | "acceptOwnerTransfer"
      | "declineOwnerTransfer"
      | "onOwnerTransfersChanged"
      | "listExtensionSignInRequests"
      | "answerExtensionSignInRequest"
      | "denyExtensionSignInRequest"
      | "unsnoozeExtensionSignIn"
      | "onExtensionSignInRequestsChanged"
    >;
  hostedServers: GestiaPHDesktopApi["hostedServers"];
  routineFeed: GestiaPHDesktopApi["routineFeed"];
  events: GestiaPHDesktopApi["events"];
  plugins: Pick<GestiaPHDesktopApi["plugins"], "onOpenListing" | "takePendingListing">;
  marketplace: Pick<GestiaPHDesktopApi["marketplace"], "onOpenListing" | "takePendingListing">;
  servers: Pick<
    GestiaPHDesktopApi["servers"],
    "onInvite" | "takePendingInvite" | "getOwnerTransfer" | "startOwnerTransfer" | "cancelOwnerTransfer"
  >;
}

export function appPort(): AppPort {
  return window.gestiaph;
}
