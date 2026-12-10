import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface TerminalPort {
  terminal: GestiaPHDesktopApi["terminal"];
}

export function terminalPort(): TerminalPort {
  return window.gestiaph;
}
