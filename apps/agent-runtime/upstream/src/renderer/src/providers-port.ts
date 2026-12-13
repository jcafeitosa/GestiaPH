import type { GestiaPHDesktopApi } from "@gestiaph/contracts/ipc";

export interface ProvidersPort {
  cancelProviderCodeLogin: GestiaPHDesktopApi["cancelProviderCodeLogin"];
  connectProvider: GestiaPHDesktopApi["connectProvider"];
  connectProviderInMainlandChina: GestiaPHDesktopApi["connectProviderInMainlandChina"];
  cancelProviderSignIn: GestiaPHDesktopApi["cancelProviderSignIn"];
  refreshAgentProviders: GestiaPHDesktopApi["refreshAgentProviders"];
  setProviderOn: GestiaPHDesktopApi["setProviderOn"];
  restartProvider: GestiaPHDesktopApi["restartProvider"];
  cancelProviderRestart: GestiaPHDesktopApi["cancelProviderRestart"];
  chooseInstalledCli: GestiaPHDesktopApi["chooseInstalledCli"];
  startProviderCodeLogin: GestiaPHDesktopApi["startProviderCodeLogin"];
  providerRuntimes: GestiaPHDesktopApi["providerRuntimes"];
  connectProviderAccount: GestiaPHDesktopApi["connectProviderAccount"];
  connectProviderAccountKey: GestiaPHDesktopApi["connectProviderAccountKey"];
  cancelProviderAccountSignIn: GestiaPHDesktopApi["cancelProviderAccountSignIn"];
  renameProviderAccount: GestiaPHDesktopApi["renameProviderAccount"];
  removeProviderAccount: GestiaPHDesktopApi["removeProviderAccount"];
  setProviderAccountPool: GestiaPHDesktopApi["setProviderAccountPool"];
  setLiveVoiceAccount: GestiaPHDesktopApi["setLiveVoiceAccount"];
  signOutProvider: GestiaPHDesktopApi["signOutProvider"];
  providerUsageResets: GestiaPHDesktopApi["providerUsageResets"];
  resetProviderUsage: GestiaPHDesktopApi["resetProviderUsage"];
  providerAdmin: GestiaPHDesktopApi["providerAdmin"];
}

export function providersPort(): ProvidersPort {
  return window.gestiaph;
}
