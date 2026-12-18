import type { DeleteSharedTableInput, GestiaPHDesktopApi, SharedTable } from "@gestiaph/contracts/ipc";

export interface ConversationPort {
  dynamicIsland: Pick<GestiaPHDesktopApi["dynamicIsland"], "openBrowserTakeover">;
  agent: Pick<
    GestiaPHDesktopApi["agent"],
    | "addPreviewPage"
    | "readAgentSessionSettings"
    | "listAgentNotificationLevels"
    | "askSideQuestion"
    | "saveSkillSuggestion"
    | "retryTurn"
    | "setAgentSessionSetting"
    | "resetAgentSessionSetting"
    | "onScopedEvent"
    | "deleteConversationMessage"
    | "deleteTable"
    | "listMemories"
    | "listPinnedMessages"
    | "listRoutines"
    | "listTables"
    | "markConversationRead"
    | "markConversationUnread"
    | "readConversationPage"
    | "releaseFilePreview"
    | "searchConversationMessages"
    | "sendMessage"
    | "setMessagePinned"
    | "withdrawFeedback"
  >;
  browser: Pick<
    GestiaPHDesktopApi["browser"],
    | "capturePreview"
    | "closeWindow"
    | "finishLocalSignIn"
    | "onLiveViewEvent"
    | "onWindowEvent"
    | "openLocalSignIn"
    | "sendLiveViewInput"
    | "startLiveView"
    | "stopLiveView"
  >;
  servers: Pick<
    GestiaPHDesktopApi["servers"],
    | "listDirectThreads"
    | "markDirectRead"
    | "onDirectMessage"
    | "onDirectTyping"
    | "readDirectConversationPage"
    | "sendDirectMessage"
    | "setDirectTyping"
  >;
  storage: Pick<GestiaPHDesktopApi["storage"], "openLocation">;
  hostAdmin: Pick<GestiaPHDesktopApi["hostAdmin"], "getAgentAccess">;
  browserDock: Pick<GestiaPHDesktopApi["browserDock"], "publishPresentation" | "onAction" | "onShown">;
}

export function conversationPort(): ConversationPort {
  return window.gestiaph;
}

export function releaseFilePreviewPage(pageUrl: string | undefined): void {
  if (!pageUrl) return;
  void conversationPort()
    .agent.releaseFilePreview(pageUrl)
    .catch(() => undefined);
}

export interface SharedTableCalls {
  listTables(): Promise<SharedTable[]>;
  deleteTable(input: DeleteSharedTableInput): Promise<void>;
}
