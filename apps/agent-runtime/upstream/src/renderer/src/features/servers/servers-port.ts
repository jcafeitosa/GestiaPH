import type { GestiaPHDesktopApi, ServerSummary } from "@gestiaph/contracts/ipc";

export interface ServersPort {
  agent: Pick<
    GestiaPHDesktopApi["agent"],
    | "getStatus"
    | "listAgents"
    | "listConversationReads"
    | "listHiddenAgents"
    | "listAgentNotificationLevels"
    | "listMcpServers"
    | "listModels"
    | "removeMcpServer"
    | "saveMcpServer"
    | "setMcpServerEnabled"
    | "testMcpServer"
    | "signInMcpServer"
    | "mcpSignInPage"
    | "mcpSignInRelay"
    | "openMcpSignInRelay"
    | "completeMcpSignInRelay"
    | "cancelMcpSignIn"
    | "signOutMcpServer"
    | "listMcpSignIns"
    | "mcpSignInApp"
    | "saveMcpSignInApp"
    | "removeMcpSignInApp"
  >;
  events: GestiaPHDesktopApi["events"];
  auth: Pick<GestiaPHDesktopApi["auth"], "onEvent">;
  browser: Pick<GestiaPHDesktopApi["browser"], "setVisible">;
  hostAdmin: Pick<
    GestiaPHDesktopApi["hostAdmin"],
    "cancelUpdate" | "getUpdateStatus" | "restartHost" | "rotateHostKey" | "startUpdate" | "updateIdentity"
  >;
  hostedServers: Pick<
    GestiaPHDesktopApi["hostedServers"],
    "list" | "openCheckout" | "openCustomCheckout" | "restart" | "wake"
  >;
  localServers: GestiaPHDesktopApi["localServers"];
  host: Pick<
    GestiaPHDesktopApi["host"],
    | "configure"
    | "getRemoteControlPolicy"
    | "getStatus"
    | "onEvent"
    | "recheckScreenRecording"
    | "rotateIdentityKey"
    | "setRemoteControlPolicy"
    | "start"
    | "stop"
    | "stopRemoteControl"
    | "updateIdentity"
  >;
  notifications: Pick<GestiaPHDesktopApi["notifications"], "onOpened" | "onWorkflowOpened">;
  remoteDesktop: Pick<
    GestiaPHDesktopApi["remoteDesktop"],
    "checkSetup" | "connect" | "disconnect" | "list" | "openSetup" | "test"
  >;
  servers: Pick<
    GestiaPHDesktopApi["servers"],
    | "getPresenceFor"
    | "join"
    | "list"
    | "onEvent"
    | "onPresence"
    | "refreshIdentity"
    | "remove"
    | "reorder"
    | "retryConnection"
    | "select"
    | "setHidden"
    | "setMuted"
    | "setNotificationLevel"
  >;
}

export function serversPort(): ServersPort {
  return window.gestiaph;
}

export type ServerAdminPort = Pick<
  GestiaPHDesktopApi["host"],
  "getPresence" | "listMembers" | "listInvites" | "createInvite" | "updateMember" | "removeMember" | "revokeInvite"
>;

export function serverAdminPort(server: Pick<ServerSummary, "id" | "kind">): ServerAdminPort {
  if (server.kind === "local") return window.gestiaph.host;
  const serverId = server.id;
  return {
    getPresence: () => window.gestiaph.servers.getPresenceFor(serverId),
    listMembers: () => window.gestiaph.servers.listMembers(serverId),
    listInvites: () => window.gestiaph.servers.listInvites(serverId),
    createInvite: (input) => window.gestiaph.servers.createInvite(input, serverId),
    updateMember: (input) => window.gestiaph.servers.updateMember(input, serverId),
    removeMember: (memberId) => window.gestiaph.servers.removeMember(memberId, serverId),
    revokeInvite: (inviteId) => window.gestiaph.servers.revokeInvite(inviteId, serverId),
  };
}

export async function activeServerId(): Promise<string> {
  if (!window.gestiaph) return "local";
  return (await window.gestiaph.servers.list()).find((item) => item.active)?.id ?? "local";
}
