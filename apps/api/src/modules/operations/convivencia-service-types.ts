import type {
	CaseAction,
	CaseState,
	CaseStatus,
	ConvivenciaRole,
} from "./convivencia-policy.ts";

export type { CaseState };

/** Append-only audit row. `seq` is assigned by the repository, per case. */
export type CaseEvent = {
	caseId: string;
	seq: number;
	action: CaseAction;
	fromStatus: CaseStatus | null;
	toStatus: CaseStatus;
	actorRole: ConvivenciaRole;
	occurredAt: Date;
};
