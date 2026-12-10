import { approvalsListSchema } from "@gestiaph/contracts/governance";
import { apiGet, apiPost } from "./client.ts";

export async function fetchApprovals() {
  const raw = await apiGet("/v1/governance/approvals");
  return approvalsListSchema.parse(raw);
}

export async function voteApproval(approvalId: string): Promise<void> {
  await apiPost(
    `/v1/governance/approvals/${encodeURIComponent(approvalId)}/vote`,
    {},
  );
}
