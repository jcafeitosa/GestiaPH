import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface VoicePort {
  voice: GestiaPHDesktopApi["voice"];
}

export function voicePort(): VoicePort {
  return window.gestiaph;
}
