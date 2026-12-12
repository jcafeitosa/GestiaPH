import type { CreditMediaGenerationKind } from "@gestiaph/contracts/credit-media";
import { mediaApprovalDefaultModelUpdate } from "@gestiaph/contracts/ipc";
import { saveMediaApprovalCredits } from "../servers/media-approval-credits-store";

export function desktopMediaApprovalDefault(serverId: () => string) {
  return async (kind: CreditMediaGenerationKind, model: string | null): Promise<void> => {
    await saveMediaApprovalCredits(serverId(), mediaApprovalDefaultModelUpdate(kind, model), window.gestiaph.hostAdmin);
  };
}
