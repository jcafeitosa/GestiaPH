// M25 use cases: load the case under the caller's coproperty, run the pure rules at the injected clock,
// save with an optimistic version check, and append one audit event. Pure rules live in convivencia-policy.ts.
// In Postgres, save and event append must share one transaction (the RLS scope is set per transaction).
import type {
	BusinessCalendar,
	ContactWindow,
} from "./convivencia-calendar.ts";
import type { CountryPack } from "./convivencia-jurisdiction.ts";
import type {
	Actor,
	CaseOrigin,
	CaseState,
	CaseTerms,
	DecisionInput,
	Result,
} from "./convivencia-policy.ts";
import * as policy from "./convivencia-policy.ts";
import type { ConvivenciaCaseRepository } from "./convivencia-repository.ts";

export type ServiceDeps = {
	repo: ConvivenciaCaseRepository;
	calendar: BusinessCalendar;
	pack: CountryPack;
	clock: () => Date;
	newId: () => string;
};

export type OpenInput = {
	affectedUnitId: string;
	origin: CaseOrigin;
	originRef?: string;
	typeCode: string;
	terms: CaseTerms;
};

export function createConvivenciaService(deps: ServiceDeps) {
	const { repo, calendar, pack, clock, newId } = deps;

	async function transition(
		coPropertyId: string,
		caseId: string,
		actor: Actor,
		action: policy.CaseAction,
		run: (state: CaseState) => Result<CaseState>,
	): Promise<Result<CaseState>> {
		const current = await repo.get(coPropertyId, caseId);
		// Another coproperty's case is reported as not found, never as forbidden: existence is not revealed.
		if (!current) return { ok: false, code: "not_found" };
		const next = run(current);
		if (!next.ok) return next;
		const saved: CaseState = { ...next.value, version: current.version + 1 };
		if (!(await repo.replace(coPropertyId, saved, current.version)))
			return { ok: false, code: "version_conflict" };
		await repo.appendEvent(coPropertyId, {
			caseId,
			action,
			fromStatus: current.status,
			toStatus: saved.status,
			actorRole: actor.role,
			occurredAt: clock(),
		});
		return { ok: true, value: saved };
	}

	return {
		windows: pack.contactWindows as readonly ContactWindow[],

		async openCase(
			coPropertyId: string,
			actor: Actor,
			input: OpenInput,
		): Promise<Result<CaseState>> {
			const r = policy.openCase(
				{ ...input, id: newId(), coPropertyId, openedAt: clock() },
				actor,
				pack,
			);
			if (!r.ok) return r;
			await repo.insert(coPropertyId, r.value);
			await repo.appendEvent(coPropertyId, {
				caseId: r.value.id,
				action: "open",
				fromStatus: null,
				toStatus: "reported",
				actorRole: actor.role,
				occurredAt: clock(),
			});
			return r;
		},

		notify(
			coPropertyId: string,
			caseId: string,
			actor: Actor,
			input: {
				recipientUnitId: string;
				facts: string;
				norm: string;
				deliveredAt: Date;
			},
		) {
			return transition(coPropertyId, caseId, actor, "notify", (s) =>
				policy.notify(s, input, actor, pack, calendar),
			);
		},

		submitDescargos(
			coPropertyId: string,
			caseId: string,
			actor: Actor,
			input: {
				text: string;
				attachmentRefs: readonly string[];
				submittedAt: Date;
			},
		) {
			return transition(coPropertyId, caseId, actor, "submit_descargos", (s) =>
				policy.submitDescargos(s, input, actor),
			);
		},

		recordCommittee(
			coPropertyId: string,
			caseId: string,
			actor: Actor,
			input: {
				actId: string;
				recordedAt: Date;
				recommendation: policy.Recommendation;
			},
		) {
			return transition(coPropertyId, caseId, actor, "record_committee", (s) =>
				policy.recordCommittee(s, input, actor, pack),
			);
		},

		decide(
			coPropertyId: string,
			caseId: string,
			actor: Actor,
			input: DecisionInput,
		) {
			return transition(coPropertyId, caseId, actor, "decide", (s) =>
				policy.decide(s, input, actor, pack, calendar),
			);
		},

		appeal(
			coPropertyId: string,
			caseId: string,
			actor: Actor,
			input: { filedAt: Date; grounds: string },
		) {
			return transition(coPropertyId, caseId, actor, "appeal", (s) =>
				policy.appeal(s, input, actor),
			);
		},

		resolveAppeal(
			coPropertyId: string,
			caseId: string,
			actor: Actor,
			input: {
				decidedAt: Date;
				result: "confirm" | "revoke";
				motivation: string;
			},
		) {
			return transition(coPropertyId, caseId, actor, "resolve_appeal", (s) =>
				policy.resolveAppeal(s, input, actor),
			);
		},

		close(
			coPropertyId: string,
			caseId: string,
			actor: Actor,
			input: { at: Date },
		) {
			return transition(coPropertyId, caseId, actor, "close", (s) =>
				policy.close(s, input, actor),
			);
		},

		async fineChargeProposal(
			coPropertyId: string,
			caseId: string,
		): Promise<Result<policy.FineChargeProposal>> {
			const s = await repo.get(coPropertyId, caseId);
			if (!s) return { ok: false, code: "not_found" };
			return policy.buildFineChargeProposal(s, pack);
		},

		get(coPropertyId: string, caseId: string): Promise<CaseState | null> {
			return repo.get(coPropertyId, caseId);
		},

		events(coPropertyId: string, caseId: string) {
			return repo.listEvents(coPropertyId, caseId);
		},
	};
}
