import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface TeamPort {
  servers: Pick<GestiaPHDesktopApi["servers"], "onPresence" | "setTyping">;
}

export function teamPort(): TeamPort {
  return window.gestiaph;
}
