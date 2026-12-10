import type { QueryClient } from "@tanstack/react-query";
import { apiPost } from "@/api/client";
import { changeActiveCoproperty } from "./active-coproperty";

/** Records the switch on the server (audit `coproperty.switch`), then makes it active on the client. */
export async function switchCoproperty(qc: QueryClient, copropertyId: string): Promise<void> {
  await apiPost("/v1/session/active-coproperty", { coproperty_id: copropertyId });
  changeActiveCoproperty(qc, copropertyId);
}
