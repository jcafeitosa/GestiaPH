import type { AttachmentDownloadProgress, GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface FilesPort {
  agent: Pick<GestiaPHDesktopApi["agent"], "listAgents">;
  storage: Pick<GestiaPHDesktopApi["storage"], "clear" | "deleteFile" | "getUsage" | "openFile"> &
    Partial<
      Pick<
        GestiaPHDesktopApi["storage"],
        | "getRemovableRuntimes"
        | "removeRemovableRuntimes"
        | "getMachineMetrics"
        | "getDisk"
        | "getLibraryFolders"
        | "changeLibraryFolders"
      >
    >;
  hostAdmin?: Pick<GestiaPHDesktopApi["hostAdmin"], "getMachineAlerts" | "setMachineAlerts">;
  backgroundProcesses?: Pick<GestiaPHDesktopApi["backgroundProcesses"], "list" | "stop">;
  onLibraryFoldersChanged?: (serverId: string, listener: () => void) => () => void;
  onFileTransfer?: (listener: (progress: AttachmentDownloadProgress) => void) => () => void;
}

export function filesPort(): FilesPort {
  const api = window.gestiaph;
  return {
    agent: api.agent,
    storage: api.storage,
    hostAdmin: api.hostAdmin,
    backgroundProcesses: api.backgroundProcesses,
    onFileTransfer: api.agent.onAttachmentDownload,
    onLibraryFoldersChanged: (serverId, listener) =>
      api.agent.onScopedEvent((scoped) => {
        if (scoped.serverId === serverId && scoped.event.type === "library-folders-changed") listener();
      }),
  };
}
