// M25 convivencia rules as pure functions. No database, no clock: callers pass instants and an actor.
// Flow: reported -> notified (descargos period open) -> committee_review -> decided -> appealed -> closed.
// A sanction is reachable only through the due-process gate in `decide`; archive goes straight to closed.
// Numeric terms (descargos and appeal business days) come from the coproperty snapshot taken at opening (RN-4).
// Decisions: D-2 (multa needs consejo decision plus asamblea acta) and D-7 (no charge without acta) follow the
// spec recommendation, marked [DECIDIDO-CEO 2026-12-10, revogavel]. D-5 (charge goes to M8 with acta) follows
// the product path, same marker. Legal basis lives in convivencia-jurisdiction.ts.
import {
	addBusinessDays,
	type BusinessCalendar,
	isContactAllowed,
} from "./convivencia-calendar.ts";
import type { CountryPack, SanctionKind } from "./convivencia-jurisdiction.ts";

export type { SanctionKind };

export type CaseStatus =
	| "reported"
	| "notified"
	| "committee_review"
	| "decided"
	| "appealed"
	| "closed";
export type CaseOutcome = "sanctioned" | "archived";
export type Recommendation = SanctionKind | "archive";
export type CaseOrigin =
	| "pqrs"
	| "porteria"
	| "incidente"
	| "manual"
	| "reserva";
export type ConvivenciaRole =
	| "admin_ph"
	| "comite_miembro"
	| "comite_presidente"
	| "consejo"
	| "afectado"
	| "porteria";
export type CaseAction =
	| "open"
	| "notify"
	| "submit_descargos"
	| "record_committee"
	| "decide"
	| "appeal"
	| "resolve_appeal"
	| "close";

/** `unitId` is the unit of the affected party when the role is `afectado`. */
export type Actor = { role: ConvivenciaRole; unitId?: string };

export type CaseTerms = {
	descargosBusinessDays: number;
	appealBusinessDays: number;
};

export type NoticeRecord = {
	deliveredAt: Date;
	facts: string;
	norm: string;
	descargosDeadline: Date;
};
export type DescargosRecord = {
	submittedAt: Date;
	text: string;
	attachmentRefs: readonly string[];
};
export type CommitteeRecord = {
	actId: string;
	recordedAt: Date;
	recommendation: Recommendation;
};
export type DecisionRecord = {
	decidedAt: Date;
	kind: Recommendation;
	motivation: string;
	noticeDeliveredAt: Date;
	appealDeadline: Date | null;
	asambleaActaId: string | null;
	amountMinor: bigint | null;
	monthlyDuesMinor: bigint | null;
};
export type AppealRecord = {
	filedAt: Date;
	grounds: string;
	resolution: "confirm" | "revoke" | null;
};

export type CaseState = {
	id: string;
	coPropertyId: string;
	countryCode: string;
	affectedUnitId: string;
	origin: CaseOrigin;
	originRef: string | null;
	typeCode: string;
	terms: CaseTerms;
	openedAt: Date;
	status: CaseStatus;
	notice: NoticeRecord | null;
	descargos: DescargosRecord[];
	committee: CommitteeRecord | null;
	decision: DecisionRecord | null;
	appeal: AppealRecord | null;
	outcome: CaseOutcome | null;
	version: number;
};

export type DueProcessStep =
	| "notice"
	| "descargos_period"
	| "committee_act"
	| "recommendation_match"
	| "reasoned_motivation"
	| "decision_notice"
	| "fine_asamblea_acta";

export type PolicyError =
	| "forbidden"
	| "invalid_transition"
	| "invalid_input"
	| "terms_not_configured"
	| "origin_ref_required"
	| "outside_contact_window"
	| "recipient_not_affected"
	| "descargos_window_open"
	| "descargos_window_closed"
	| "appeal_window_open"
	| "appeal_window_closed"
	| "sanction_kind_not_allowed"
	| "due_process_incomplete"
	| "fine_cap_unknown"
	| "fine_over_cap"
	| "not_closed_sanctioned"
	| "not_a_fine"
	| "approval_acta_required"
	| "reservation_not_no_show"
	| "no_show_penalty_disabled"
	| "not_found"
	| "version_conflict";

export type Fail = {
	ok: false;
	code: PolicyError;
	missing?: readonly DueProcessStep[];
};
export type Result<T> = { ok: true; value: T } | Fail;

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (code: PolicyError, missing?: readonly DueProcessStep[]): Fail =>
	missing ? { ok: false, code, missing } : { ok: false, code };

const ORIGINS: readonly CaseOrigin[] = [
	"pqrs",
	"porteria",
	"incidente",
	"manual",
	"reserva",
];

/** Who may perform each action. Portería reports facts through admin and never decides (RN-11). */
const ACTION_ROLES: Readonly<Record<CaseAction, readonly ConvivenciaRole[]>> = {
	open: ["admin_ph"],
	notify: ["admin_ph"],
	submit_descargos: ["afectado"],
	record_committee: ["comite_presidente", "comite_miembro"],
	decide: ["consejo"],
	appeal: ["afectado"],
	resolve_appeal: ["consejo"],
	close: ["admin_ph"],
};

function allowed(actor: Actor, action: CaseAction, state?: CaseState): boolean {
	if (!ACTION_ROLES[action].includes(actor.role)) return false;
	if (actor.role === "afectado")
		return state !== undefined && actor.unitId === state.affectedUnitId;
	return true;
}

const nonEmpty = (s: string | undefined | null): s is string =>
	typeof s === "string" && s.trim().length > 0;
const validDate = (d: Date) =>
	d instanceof Date && Number.isFinite(d.getTime());

function validTerms(t: CaseTerms): boolean {
	return (
		Number.isInteger(t.descargosBusinessDays) &&
		t.descargosBusinessDays >= 1 &&
		Number.isInteger(t.appealBusinessDays) &&
		t.appealBusinessDays >= 1
	);
}

function sanctionKindAllowed(pack: CountryPack, kind: Recommendation): boolean {
	return kind === "archive" || pack.allowedSanctionKinds.includes(kind);
}

/** The descargos period is closed when its deadline has passed or the affected party has submitted. */
function descargosClosed(state: CaseState, at: Date): boolean {
	if (!state.notice) return false;
	return (
		at.getTime() > state.notice.descargosDeadline.getTime() ||
		state.descargos.length > 0
	);
}

export function openCase(
	input: {
		id: string;
		coPropertyId: string;
		affectedUnitId: string;
		origin: CaseOrigin;
		originRef?: string;
		typeCode: string;
		terms: CaseTerms;
		openedAt: Date;
	},
	actor: Actor,
	pack: CountryPack,
): Result<CaseState> {
	if (!allowed(actor, "open")) return fail("forbidden");
	if (
		![input.id, input.coPropertyId, input.affectedUnitId, input.typeCode].every(
			nonEmpty,
		) ||
		!validDate(input.openedAt)
	) {
		return fail("invalid_input");
	}
	if (!ORIGINS.includes(input.origin)) return fail("invalid_input");
	if (input.origin === "pqrs" && !nonEmpty(input.originRef))
		return fail("origin_ref_required");
	if (!validTerms(input.terms)) return fail("terms_not_configured");
	return ok({
		id: input.id,
		coPropertyId: input.coPropertyId,
		countryCode: pack.countryCode,
		affectedUnitId: input.affectedUnitId,
		origin: input.origin,
		originRef: input.originRef ?? null,
		typeCode: input.typeCode,
		terms: { ...input.terms },
		openedAt: input.openedAt,
		status: "reported",
		notice: null,
		descargos: [],
		committee: null,
		decision: null,
		appeal: null,
		outcome: null,
		version: 1,
	});
}

export function notify(
	state: CaseState,
	input: {
		recipientUnitId: string;
		facts: string;
		norm: string;
		deliveredAt: Date;
	},
	actor: Actor,
	pack: CountryPack,
	calendar: BusinessCalendar,
): Result<CaseState> {
	if (!allowed(actor, "notify", state)) return fail("forbidden");
	if (state.status !== "reported") return fail("invalid_transition");
	// RN-5: the notice goes to the affected party only.
	if (input.recipientUnitId !== state.affectedUnitId)
		return fail("recipient_not_affected");
	if (
		!nonEmpty(input.facts) ||
		!nonEmpty(input.norm) ||
		!validDate(input.deliveredAt)
	)
		return fail("invalid_input");
	// RN-6: a delivery receipt outside the contact window is not a valid notification.
	if (
		!isContactAllowed(
			input.deliveredAt,
			pack.contactWindows,
			calendar,
			pack.utcOffsetMinutes,
			pack.excludeHolidaysFromContact,
		)
	) {
		return fail("outside_contact_window");
	}
	const descargosDeadline = addBusinessDays(
		input.deliveredAt,
		state.terms.descargosBusinessDays,
		calendar,
		pack.utcOffsetMinutes,
	);
	return ok({
		...state,
		status: "notified",
		notice: {
			deliveredAt: input.deliveredAt,
			facts: input.facts,
			norm: input.norm,
			descargosDeadline,
		},
	});
}

export function submitDescargos(
	state: CaseState,
	input: { text: string; attachmentRefs: readonly string[]; submittedAt: Date },
	actor: Actor,
): Result<CaseState> {
	if (!allowed(actor, "submit_descargos", state)) return fail("forbidden");
	if (state.status !== "notified" || !state.notice)
		return fail("invalid_transition");
	if (!nonEmpty(input.text) || !validDate(input.submittedAt))
		return fail("invalid_input");
	if (input.submittedAt.getTime() < state.notice.deliveredAt.getTime())
		return fail("invalid_input");
	if (input.submittedAt.getTime() > state.notice.descargosDeadline.getTime())
		return fail("descargos_window_closed");
	return ok({
		...state,
		descargos: [
			...state.descargos,
			{
				submittedAt: input.submittedAt,
				text: input.text,
				attachmentRefs: [...input.attachmentRefs],
			},
		],
	});
}

export function recordCommittee(
	state: CaseState,
	input: { actId: string; recordedAt: Date; recommendation: Recommendation },
	actor: Actor,
	pack: CountryPack,
): Result<CaseState> {
	if (!allowed(actor, "record_committee")) return fail("forbidden");
	if (state.status !== "notified") return fail("invalid_transition");
	if (!nonEmpty(input.actId) || !validDate(input.recordedAt))
		return fail("invalid_input");
	if (!sanctionKindAllowed(pack, input.recommendation))
		return fail("sanction_kind_not_allowed");
	// RN-8: the committee recommends only once the affected party had the chance to answer.
	if (!descargosClosed(state, input.recordedAt))
		return fail("descargos_window_open");
	return ok({
		...state,
		status: "committee_review",
		committee: {
			actId: input.actId,
			recordedAt: input.recordedAt,
			recommendation: input.recommendation,
		},
	});
}

export type DecisionInput = {
	kind: Recommendation;
	motivation: string;
	decidedAt: Date;
	noticeDeliveredAt: Date;
	asambleaActaId?: string;
	amountMinor?: bigint;
	monthlyDuesMinor?: bigint;
};

/**
 * Every due-process step a decision needs. Empty array means the decision may be recorded. Used by `decide`
 * and by tests that check the gate one step at a time.
 */
export function dueProcessGaps(
	state: CaseState,
	input: DecisionInput,
	pack: CountryPack,
	calendar: BusinessCalendar,
): DueProcessStep[] {
	const gaps: DueProcessStep[] = [];
	if (!state.notice) gaps.push("notice");
	if (state.notice && !descargosClosed(state, input.decidedAt))
		gaps.push("descargos_period");
	if (!state.committee) gaps.push("committee_act");
	else if (
		input.kind !== "archive" &&
		input.kind !== state.committee.recommendation
	)
		gaps.push("recommendation_match");
	if (!nonEmpty(input.motivation)) gaps.push("reasoned_motivation");
	const notified =
		validDate(input.noticeDeliveredAt) &&
		input.noticeDeliveredAt.getTime() <= input.decidedAt.getTime() &&
		isContactAllowed(
			input.noticeDeliveredAt,
			pack.contactWindows,
			calendar,
			pack.utcOffsetMinutes,
			pack.excludeHolidaysFromContact,
		);
	if (!notified) gaps.push("decision_notice");
	if (input.kind === "multa" && !nonEmpty(input.asambleaActaId))
		gaps.push("fine_asamblea_acta");
	return gaps;
}

export function decide(
	state: CaseState,
	input: DecisionInput,
	actor: Actor,
	pack: CountryPack,
	calendar: BusinessCalendar,
): Result<CaseState> {
	if (!allowed(actor, "decide")) return fail("forbidden");
	if (state.status !== "committee_review") return fail("invalid_transition");
	if (!sanctionKindAllowed(pack, input.kind))
		return fail("sanction_kind_not_allowed");
	if (![input.decidedAt, input.noticeDeliveredAt].every(validDate))
		return fail("invalid_input");
	const gaps = dueProcessGaps(state, input, pack, calendar);
	if (gaps.length > 0) return fail("due_process_incomplete", gaps);

	let amountMinor: bigint | null = null;
	let monthlyDuesMinor: bigint | null = null;
	if (input.kind === "multa") {
		// Fail closed: without a counsel-confirmed cap no fine can be recorded.
		if (pack.maxFineMonthlyDues === null) return fail("fine_cap_unknown");
		if (input.amountMinor === undefined || input.amountMinor <= 0n)
			return fail("invalid_input");
		if (input.monthlyDuesMinor === undefined || input.monthlyDuesMinor <= 0n)
			return fail("invalid_input");
		if (
			input.amountMinor >
			BigInt(pack.maxFineMonthlyDues) * input.monthlyDuesMinor
		)
			return fail("fine_over_cap");
		amountMinor = input.amountMinor;
		monthlyDuesMinor = input.monthlyDuesMinor;
	}

	const decision: DecisionRecord = {
		decidedAt: input.decidedAt,
		kind: input.kind,
		motivation: input.motivation,
		noticeDeliveredAt: input.noticeDeliveredAt,
		appealDeadline: null,
		asambleaActaId:
			input.kind === "multa" ? (input.asambleaActaId ?? null) : null,
		amountMinor,
		monthlyDuesMinor,
	};
	if (input.kind === "archive") {
		return ok({ ...state, status: "closed", decision, outcome: "archived" });
	}
	decision.appealDeadline = addBusinessDays(
		input.noticeDeliveredAt,
		state.terms.appealBusinessDays,
		calendar,
		pack.utcOffsetMinutes,
	);
	return ok({ ...state, status: "decided", decision, outcome: null });
}

export function appeal(
	state: CaseState,
	input: { filedAt: Date; grounds: string },
	actor: Actor,
): Result<CaseState> {
	if (!allowed(actor, "appeal", state)) return fail("forbidden");
	if (state.status !== "decided" || !state.decision?.appealDeadline)
		return fail("invalid_transition");
	if (!validDate(input.filedAt) || !nonEmpty(input.grounds))
		return fail("invalid_input");
	if (input.filedAt.getTime() > state.decision.appealDeadline.getTime())
		return fail("appeal_window_closed");
	return ok({
		...state,
		status: "appealed",
		appeal: {
			filedAt: input.filedAt,
			grounds: input.grounds,
			resolution: null,
		},
	});
}

export function resolveAppeal(
	state: CaseState,
	input: { decidedAt: Date; result: "confirm" | "revoke"; motivation: string },
	actor: Actor,
): Result<CaseState> {
	if (!allowed(actor, "resolve_appeal")) return fail("forbidden");
	if (state.status !== "appealed" || !state.appeal)
		return fail("invalid_transition");
	if (
		!validDate(input.decidedAt) ||
		input.decidedAt.getTime() < state.appeal.filedAt.getTime()
	)
		return fail("invalid_input");
	if (!nonEmpty(input.motivation))
		return fail("due_process_incomplete", ["reasoned_motivation"]);
	return ok({
		...state,
		status: "closed",
		appeal: { ...state.appeal, resolution: input.result },
		outcome: input.result === "confirm" ? "sanctioned" : "archived",
	});
}

export function close(
	state: CaseState,
	input: { at: Date },
	actor: Actor,
): Result<CaseState> {
	if (!allowed(actor, "close")) return fail("forbidden");
	if (state.status !== "decided" || !state.decision?.appealDeadline)
		return fail("invalid_transition");
	if (!validDate(input.at)) return fail("invalid_input");
	if (input.at.getTime() < state.decision.appealDeadline.getTime())
		return fail("appeal_window_open");
	return ok({ ...state, status: "closed", outcome: "sanctioned" });
}

export type FineChargeProposal = {
	caseId: string;
	affectedUnitId: string;
	countryCode: string;
	amountMinor: bigint;
	currency: string;
	approvalActaId: string;
	/** Proposal only. M8 creates a charge after this, and only with the acta above. */
	target: "M8";
};

/** RN-1 / D-7: a fine is proposed to M8 only when the case is closed as sanctioned and an asamblea acta exists. */
export function buildFineChargeProposal(
	state: CaseState,
	pack: CountryPack,
): Result<FineChargeProposal> {
	if (state.status !== "closed" || state.outcome !== "sanctioned")
		return fail("not_closed_sanctioned");
	if (state.decision?.kind !== "multa" || state.decision.amountMinor === null)
		return fail("not_a_fine");
	if (!nonEmpty(state.decision.asambleaActaId))
		return fail("approval_acta_required");
	return ok({
		caseId: state.id,
		affectedUnitId: state.affectedUnitId,
		countryCode: pack.countryCode,
		amountMinor: state.decision.amountMinor,
		currency: pack.currency,
		approvalActaId: state.decision.asambleaActaId,
		target: "M8",
	});
}

export type ReservationSnapshot = {
	id: string;
	unitId: string;
	status: "pending" | "confirmed" | "rejected" | "cancelled";
	endsAt: Date;
	/** null when attendance was not recorded: an unknown attendance is never a no-show. */
	attended: boolean | null;
};

export type NoShowCaseDraft = {
	origin: "reserva";
	originRef: string;
	affectedUnitId: string;
	typeCode: "NO_SHOW";
};

/**
 * M7 hook (M7 RN-12, Q-4 `[RESOLVIDO-PROVISORIO, revisao juridica pendente]`). Produces a draft only. The admin
 * still opens the case, so no penalty runs without triage and the due process that follows. Disabled unless the
 * coproperty reglamento enables it (fail closed).
 */
export function noShowCaseDraft(
	reservation: ReservationSnapshot,
	opts: { penaltyEnabled: boolean },
	now: Date,
): Result<NoShowCaseDraft> {
	if (!opts.penaltyEnabled) return fail("no_show_penalty_disabled");
	if (reservation.status !== "confirmed")
		return fail("reservation_not_no_show");
	if (reservation.endsAt.getTime() > now.getTime())
		return fail("reservation_not_no_show");
	if (reservation.attended !== false) return fail("reservation_not_no_show");
	return ok({
		origin: "reserva",
		originRef: reservation.id,
		affectedUnitId: reservation.unitId,
		typeCode: "NO_SHOW",
	});
}
