import {
  approvalsListSchema,
  rendicionStatusSchema,
} from "@gestiaph/contracts/governance";
import { apiGet, apiPost } from "./client.ts";

export async function fetchApprovals() {
  const raw = await apiGet<unknown>("/v1/governance/approvals");
  return approvalsListSchema.parse(raw);
}

export async function voteApproval(approvalId: string) {
  return apiPost<{ approval: unknown }>(
    `/v1/governance/approvals/${approvalId}/vote`,
    {},
  );
}

export async function fetchRendicionStatus() {
  const raw = await apiGet<unknown>("/v1/governance/rendicion-status");
  return rendicionStatusSchema.parse(raw);
}