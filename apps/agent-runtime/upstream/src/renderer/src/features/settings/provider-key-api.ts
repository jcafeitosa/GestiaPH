import type { ProviderAdminDesktopApi } from "@gestiaph/contracts/ipc";
import type { ProviderKeyApi } from "@gestiaph/ui/features/settings/OpenCodeKeyDialog";

export const providerKeyApi: ProviderKeyApi = {
  getProviderApiKeyState: (provider) => window.gestiaph.getProviderApiKeyState(provider),
  setProviderApiKey: (input) => window.gestiaph.setProviderApiKey(input),
  clearProviderApiKey: (provider) => window.gestiaph.clearProviderApiKey(provider),
  openExternal: (destination) => window.gestiaph.openExternal(destination),
};

export function hostProviderKeyApi(
  admin: () => ProviderAdminDesktopApi,
  serverId: string,
  openExternal: ProviderKeyApi["openExternal"] = (destination) => window.gestiaph.openExternal(destination),
): ProviderKeyApi {
  return {
    onHost: true,
    getProviderApiKeyState: (provider) => admin().getApiKeyState(provider, serverId),
    setProviderApiKey: (input) => admin().setApiKey(input, serverId),
    clearProviderApiKey: (provider) => admin().clearApiKey(provider, serverId),
    openExternal,
  };
}
