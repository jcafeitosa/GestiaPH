import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface RemoteDesktopPort {
  remoteDesktop: Pick<
    GestiaPHDesktopApi["remoteDesktop"],
    "connect" | "disconnect" | "list" | "onEvent" | "selectDisplay"
  >;
}

export function remoteDesktopPort(): RemoteDesktopPort {
  return window.gestiaph;
}
