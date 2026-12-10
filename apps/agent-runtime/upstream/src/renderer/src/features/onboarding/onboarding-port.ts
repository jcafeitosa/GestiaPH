import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface OnboardingPort {
  getSetupState: GestiaPHDesktopApi["getSetupState"];
  saveSetup: GestiaPHDesktopApi["saveSetup"];
  onSetupState: GestiaPHDesktopApi["onSetupState"];
  servers: Pick<GestiaPHDesktopApi["servers"], "previewInvite">;
  openUrl: GestiaPHDesktopApi["openUrl"];
  getAnalyticsDefault: GestiaPHDesktopApi["getAnalyticsDefault"];
}

export function onboardingPort(): OnboardingPort {
  return window.gestiaph;
}
