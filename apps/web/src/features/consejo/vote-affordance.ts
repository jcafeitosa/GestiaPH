import type { Approval } from "./api.ts";

/** The server computes this capability from the current tenant context, not cached client roles. */
export function canOfferVote(status: Approval["status"], canVote: boolean | undefined): boolean {
  return status === "pending" && canVote === true;
}
