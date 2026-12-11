// Consumption contract with M36 (council approvals, owned by the F4 thread). M53 opens a vote when it holds an act and reads
// the outcome to release the hold. It never writes approval rows itself, and it never decides a vote.
//
// M53 RN-28 / D-19: the vote is BOARD_MAJORITY, module_ref M53, subject_type "fraud_hold", subject_id = hold id.
// Without a wired adapter the hold stays open, which is the fail-closed outcome.
export type CouncilVoteStatus = "pending" | "approved" | "rejected";

export type CouncilOpenInput = {
  copropertyId: string;
  managementCompanyId: string;
  actorUserId: string;
  /** Always "fraud_hold" for M53 holds. */
  subjectType: "fraud_hold";
  /** The hold id. */
  subjectId: string;
  /** Always "BOARD_MAJORITY" for M53 (D-19). The quorum comes from the council's rule (quorum_rule). */
  policy: "BOARD_MAJORITY";
  moduleRef: "M53";
  amountCop: number | null;
};

export type CouncilVoteRecord = {
  approvalId: string;
  copropertyId: string;
  status: CouncilVoteStatus;
  subjectType: string;
  subjectId: string;
};

export interface CouncilApprovalPort {
  /** Opens the vote. Returns the approval id, or null when no council adapter answers (the hold stays open). */
  openVote(input: CouncilOpenInput): Promise<{ approvalId: string } | null>;
  /** Reads the vote by id within a coproperty. Null when it does not exist there. */
  readVote(approvalId: string, copropertyId: string): Promise<CouncilVoteRecord | null>;
}

/** Default adapter: no M36 consumer is wired. Opens nothing and reads nothing, so no hold can be released through it. */
export const unwiredCouncilApproval: CouncilApprovalPort = {
  // TODO(F4 integrator): wire the M36 adapter (governance approvals, branch owned by F4). M36 must accept module_ref M53 and
  // the subject_type/subject_id pair; today apps/api/src/modules/governance/store.ts only has module_ref M36/M32/M10.
  // The consume contract for releases: a vote in status "approved" with subjectType "fraud_hold" and subjectId = hold id.
  async openVote() {
    return null;
  },
  async readVote() {
    return null;
  },
};
