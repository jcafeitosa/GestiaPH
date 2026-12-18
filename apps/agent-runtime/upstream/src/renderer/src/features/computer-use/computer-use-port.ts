import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface ComputerUsePort {
  computerUse: GestiaPHDesktopApi["computerUse"];
  remoteDesktop: Pick<GestiaPHDesktopApi["remoteDesktop"], "checkSetup">;
  update: Pick<GestiaPHDesktopApi["update"], "getStatus" | "restartWhenIdle">;
}

export function computerUsePort(): ComputerUsePort {
  return window.gestiaph;
}
