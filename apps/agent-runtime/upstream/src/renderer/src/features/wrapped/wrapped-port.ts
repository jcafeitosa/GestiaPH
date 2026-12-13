import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface WrappedPort {
  agent: Pick<GestiaPHDesktopApi["agent"], "getServerRecap">;
}

export function wrappedPort(): WrappedPort {
  return window.gestiaph;
}
