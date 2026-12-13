import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface AgentDockPort {
  agentDock: GestiaPHDesktopApi["agentDock"];
  agent: Pick<
    GestiaPHDesktopApi["agent"],
    "respondToBrowserSecret" | "importAttachmentData" | "discardDraftAttachment"
  >;
}

export function agentDockPort(): AgentDockPort {
  return window.gestiaph;
}
