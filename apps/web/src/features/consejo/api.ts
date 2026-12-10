import { approvalRecordSchema, rendicionStatusSchema } from "@gestiaph/contracts/governance";
import { obligationSchema } from "@gestiaph/contracts/operations";
import { apiGet } from "@/api/client.ts";

export type Approval = ReturnType<typeof approvalRecordSchema.parse>;
export type Obligation = ReturnType<typeof obligationSchema.parse>;
export type RendicionStatus = ReturnType<typeof rendicionStatusSchema.parse>;

export async function fetchRendicionStatus(): Promise<RendicionStatus> {
  return rendicionStatusSchema.parse(await apiGet("/v1/governance/rendicion-status"));
}
