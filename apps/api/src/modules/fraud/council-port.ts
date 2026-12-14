// Consumption contract with M36 (council approvals, owned by the F4 thread). M53 opens a vote when it holds an act and reads
// the outcome to release the hold. It never writes approval rows itself, and it never decides a vote.
//
// M53 RN-28 / D-19: the vote is BOARD_MAJORITY, module_ref M53, subject_type "fraud_hold", subject_id = hold id.
// Without a wired adapter the hold stays open, which is the fail-closed outcome.
//
// Both operations run inside the caller's transaction (#545): the vote, its M6 notifications and the hold update
// commit or roll back together with the assessment that opened the hold.
import type { DbTx } from "../../tenant/rls.ts";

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
	amountMinor: number | null;
};

export type CouncilVoteRecord = {
	approvalId: string;
	copropertyId: string;
	status: CouncilVoteStatus;
	subjectType: string;
	subjectId: string;
};

export interface CouncilApprovalPort {
	/**
	 * Opens the vote inside the caller's transaction and notifies every council member. Returns the approval id,
	 * or null when no eligible council member can vote (the hold stays open, fail-closed).
	 */
	openVote(tx: DbTx, input: CouncilOpenInput): Promise<{ approvalId: string } | null>;
	/** Reads the vote by id within a coproperty, inside the caller's transaction. Null when it does not exist there. */
	readVote(
		tx: DbTx,
		approvalId: string,
		copropertyId: string,
	): Promise<CouncilVoteRecord | null>;
}

/** Default adapter: opens nothing and reads nothing, so no hold can be released through it. */
export const unwiredCouncilApproval: CouncilApprovalPort = {
	async openVote() {
		return null;
	},
	async readVote() {
		return null;
	},
};
