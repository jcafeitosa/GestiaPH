// M25 convivencia rules as pure functions. Each test fails with a plausible defect: a sanction without a due
// process step, a fine without the asamblea acta, a fine when the cap is unknown, a committee that meets before
// the descargos period closes, and so on. Dates are derived from the clock (no literal "now").
import { describe, expect, test } from "bun:test";
import {
	addBusinessDays,
	createCalendar,
	dayKeyOf,
	instantAt,
	shiftDay,
	weekdayOf,
} from "./convivencia-calendar.ts";
import {
	CO_CONVIVENCIA_PACK,
	type CountryPack,
} from "./convivencia-jurisdiction.ts";
import {
	type Actor,
	appeal,
	buildFineChargeProposal,
	type CaseState,
	close,
	type DecisionInput,
	decide,
	dueProcessGaps,
	noShowCaseDraft,
	notify,
	openCase,
	recordCommittee,
	resolveAppeal,
	submitDescargos,
} from "./convivencia-policy.ts";

const OFFSET = -5 * 60;
const CAL = createCalendar([]);
const PACK = CO_CONVIVENCIA_PACK;
// Test-only cap. The real CO pack keeps the cap null until counsel confirms it.
const PACK_WITH_CAP: CountryPack = { ...PACK, maxFineMonthlyDues: 5 };
const TERMS = { descargosBusinessDays: 3, appealBusinessDays: 2 };

const ADMIN: Actor = { role: "admin_ph" };
const CONSEJO: Actor = { role: "consejo" };
const PRESIDENTE: Actor = { role: "comite_presidente" };
const MIEMBRO: Actor = { role: "comite_miembro" };
const AFECTADO: Actor = { role: "afectado", unitId: "2001" };
const OTHER_UNIT: Actor = { role: "afectado", unitId: "3001" };
const PORTERIA: Actor = { role: "porteria" };

function nextWeekday(wd: number): string {
	let day = dayKeyOf(new Date(), OFFSET);
	do day = shiftDay(day, 1);
	while (weekdayOf(day) !== wd);
	return day;
}
const MONDAY = nextWeekday(1);
const later = (n: number) => shiftDay(MONDAY, n);
const at = (day: string, hour: number, minute = 0) =>
	instantAt(day, hour * 60 + minute, OFFSET);
const endOf = (day: string) =>
	new Date(instantAt(day, 1440, OFFSET).getTime() - 1);

function opened(pack: CountryPack = PACK): CaseState {
	const r = openCase(
		{
			id: "case-1",
			coPropertyId: "co-a",
			affectedUnitId: "2001",
			origin: "manual",
			typeCode: "RUIDO",
			terms: TERMS,
			openedAt: at(MONDAY, 8),
		},
		ADMIN,
		pack,
	);
	if (!r.ok) throw new Error(`open failed: ${r.code}`);
	return r.value;
}

function notified(pack: CountryPack = PACK): CaseState {
	const r = notify(
		opened(pack),
		{
			recipientUnitId: "2001",
			facts: "Ruido after 22:00",
			norm: "Reglamento art. 5",
			deliveredAt: at(MONDAY, 9),
		},
		ADMIN,
		pack,
		CAL,
	);
	if (!r.ok) throw new Error(`notify failed: ${r.code}`);
	return r.value;
}

/** Committee reached only after the descargos deadline has passed. */
function inCommittee(
	pack: CountryPack = PACK,
	recommendation: "archive" | "amonestacion" | "multa" = "multa",
): CaseState {
	const r = recordCommittee(
		notified(pack),
		{ actId: "acta-comite-1", recordedAt: at(later(4), 9), recommendation },
		PRESIDENTE,
		pack,
	);
	if (!r.ok) throw new Error(`committee failed: ${r.code}`);
	return r.value;
}

function decision(over: Partial<DecisionInput> = {}): DecisionInput {
	return {
		kind: "multa",
		motivation: "Hechos probados con descargos evaluados",
		decidedAt: at(later(4), 11),
		noticeDeliveredAt: at(later(4), 10),
		asambleaActaId: "acta-asamblea-1",
		amountMinor: 50_000_00n,
		monthlyDuesMinor: 300_000_00n,
		...over,
	};
}

describe("RN-1 / D-7: a fine needs the asamblea acta", () => {
	test("a multa without asamblea acta is refused and names the missing step", () => {
		const r = decide(
			inCommittee(),
			decision({ asambleaActaId: undefined }),
			CONSEJO,
			PACK_WITH_CAP,
			CAL,
		);
		expect(r).toEqual({
			ok: false,
			code: "due_process_incomplete",
			missing: ["fine_asamblea_acta"],
		});
	});

	test("a multa with consejo decision and asamblea acta is recorded as decided, with the appeal deadline set", () => {
		const r = decide(inCommittee(), decision(), CONSEJO, PACK_WITH_CAP, CAL);
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		expect(r.value.status).toBe("decided");
		expect(r.value.decision?.appealDeadline).toEqual(
			addBusinessDays(at(later(4), 10), TERMS.appealBusinessDays, CAL, OFFSET),
		);
	});

	test("with no counsel-confirmed cap (CO pack as shipped) a fine is refused, fail closed", () => {
		const r = decide(inCommittee(), decision(), CONSEJO, PACK, CAL);
		expect(r).toEqual({ ok: false, code: "fine_cap_unknown" });
	});

	test("a fine above the cap in monthly dues is refused", () => {
		const r = decide(
			inCommittee(),
			decision({ amountMinor: 1_500_000_00n + 1n }),
			CONSEJO,
			PACK_WITH_CAP,
			CAL,
		);
		expect(r).toEqual({ ok: false, code: "fine_over_cap" });
	});

	test("a fine proposal to M8 exists only after the case closes as sanctioned with the acta", () => {
		const d = decide(inCommittee(), decision(), CONSEJO, PACK_WITH_CAP, CAL);
		if (!d.ok) throw new Error(d.code);
		expect(buildFineChargeProposal(d.value, PACK_WITH_CAP)).toEqual({
			ok: false,
			code: "not_closed_sanctioned",
		});

		const appealed = appeal(
			d.value,
			{ filedAt: at(later(4), 14), grounds: "Pruebas nuevas" },
			AFECTADO,
		);
		expect(appealed.ok).toBe(true);
		const resolved = appealed.ok
			? resolveAppeal(
					appealed.value,
					{
						decidedAt: at(later(5), 9),
						result: "confirm",
						motivation: "Se confirma",
					},
					CONSEJO,
				)
			: null;
		if (!resolved?.ok) throw new Error("resolve failed");
		const proposal = buildFineChargeProposal(resolved.value, PACK_WITH_CAP);
		expect(proposal).toEqual({
			ok: true,
			value: {
				caseId: "case-1",
				affectedUnitId: "2001",
				countryCode: "CO",
				amountMinor: 50_000_00n,
				currency: "COP",
				approvalActaId: "acta-asamblea-1",
				target: "M8",
			},
		});
	});

	test("an archived case never produces a charge proposal", () => {
		const d = decide(
			inCommittee(PACK, "archive"),
			{ ...decision({ kind: "archive" }), asambleaActaId: undefined },
			CONSEJO,
			PACK,
			CAL,
		);
		expect(d.ok).toBe(true);
		if (d.ok)
			expect(buildFineChargeProposal(d.value, PACK)).toEqual({
				ok: false,
				code: "not_closed_sanctioned",
			});
	});
});

describe("due-process gate: no sanction without each step", () => {
	test("a decision cannot be recorded from reported (no notice)", () => {
		expect(decide(opened(), decision(), CONSEJO, PACK_WITH_CAP, CAL)).toEqual({
			ok: false,
			code: "invalid_transition",
		});
	});

	test("a decision cannot be recorded from notified (no committee act)", () => {
		expect(decide(notified(), decision(), CONSEJO, PACK_WITH_CAP, CAL)).toEqual(
			{ ok: false, code: "invalid_transition" },
		);
	});

	test("the gate lists the missing notice on a bare case", () => {
		expect(dueProcessGaps(opened(), decision(), PACK_WITH_CAP, CAL)).toContain(
			"notice",
		);
	});

	test("the gate lists a committee act that is missing even when the notice exists", () => {
		expect(
			dueProcessGaps(notified(), decision(), PACK_WITH_CAP, CAL),
		).toContain("committee_act");
	});

	test("the descargos period must have closed before the decision", () => {
		const committee = inCommittee();
		const early = decision({
			decidedAt: at(later(1), 11),
			noticeDeliveredAt: at(later(1), 10),
		});
		expect(dueProcessGaps(committee, early, PACK_WITH_CAP, CAL)).toContain(
			"descargos_period",
		);
	});

	test("a decision notice delivered outside the contact window is a gap", () => {
		const sunday = shiftDay(MONDAY, 6);
		const gaps = dueProcessGaps(
			inCommittee(),
			decision({
				noticeDeliveredAt: at(sunday, 10),
				decidedAt: at(sunday, 11),
			}),
			PACK_WITH_CAP,
			CAL,
		);
		expect(gaps).toContain("decision_notice");
	});

	test("a decision without a reasoned motivation is a gap", () => {
		expect(
			dueProcessGaps(
				inCommittee(),
				decision({ motivation: "   " }),
				PACK_WITH_CAP,
				CAL,
			),
		).toContain("reasoned_motivation");
	});

	test("a sanction that the committee did not recommend is a gap", () => {
		const committee = inCommittee(PACK, "amonestacion");
		expect(
			dueProcessGaps(
				committee,
				decision({ kind: "multa" }),
				PACK_WITH_CAP,
				CAL,
			),
		).toContain("recommendation_match");
	});

	test("the consejo may archive even when the committee recommended a sanction", () => {
		const d = decide(
			inCommittee(PACK, "multa"),
			decision({ kind: "archive", asambleaActaId: undefined }),
			CONSEJO,
			PACK,
			CAL,
		);
		expect(d.ok).toBe(true);
		if (d.ok)
			expect(d.value).toMatchObject({ status: "closed", outcome: "archived" });
	});

	test("the committee cannot meet while the descargos period is still open", () => {
		const r = recordCommittee(
			notified(),
			{
				actId: "acta-1",
				recordedAt: at(later(1), 9),
				recommendation: "amonestacion",
			},
			PRESIDENTE,
			PACK,
		);
		expect(r).toEqual({ ok: false, code: "descargos_window_open" });
	});

	test("any committee member may record the act, while portería may not", () => {
		const s = submitDescargos(
			notified(),
			{ text: "Respuesta", attachmentRefs: [], submittedAt: at(later(1), 9) },
			AFECTADO,
		);
		if (!s.ok) throw new Error(s.code);
		expect(
			recordCommittee(
				s.value,
				{
					actId: "acta-2",
					recordedAt: at(later(1), 15),
					recommendation: "amonestacion",
				},
				MIEMBRO,
				PACK,
			).ok,
		).toBe(true);
		expect(
			recordCommittee(
				s.value,
				{
					actId: "acta-2",
					recordedAt: at(later(1), 15),
					recommendation: "amonestacion",
				},
				PORTERIA,
				PACK,
			),
		).toEqual({ ok: false, code: "forbidden" });
	});

	test("the committee may meet early once the affected party has answered", () => {
		const s = submitDescargos(
			notified(),
			{
				text: "No fue mi unidad",
				attachmentRefs: [],
				submittedAt: at(later(1), 9),
			},
			AFECTADO,
		);
		if (!s.ok) throw new Error(s.code);
		const r = recordCommittee(
			s.value,
			{
				actId: "acta-1",
				recordedAt: at(later(1), 15),
				recommendation: "amonestacion",
			},
			PRESIDENTE,
			PACK,
		);
		expect(r.ok).toBe(true);
	});

	test("an amonestacion decision can be recorded once the gate is complete, with no asamblea acta", () => {
		const d = decide(
			inCommittee(PACK, "amonestacion"),
			decision({
				kind: "amonestacion",
				asambleaActaId: undefined,
				amountMinor: undefined,
				monthlyDuesMinor: undefined,
			}),
			CONSEJO,
			PACK,
			CAL,
		);
		expect(d.ok).toBe(true);
	});

	test("close is refused while the appeal window is open", () => {
		const d = decide(
			inCommittee(PACK, "amonestacion"),
			decision({
				kind: "amonestacion",
				asambleaActaId: undefined,
				amountMinor: undefined,
				monthlyDuesMinor: undefined,
			}),
			CONSEJO,
			PACK,
			CAL,
		);
		if (!d.ok) throw new Error(d.code);
		expect(close(d.value, { at: at(later(4), 12) }, ADMIN)).toEqual({
			ok: false,
			code: "appeal_window_open",
		});
	});

	test("an appeal filed after the window is refused", () => {
		const d = decide(
			inCommittee(PACK, "amonestacion"),
			decision({
				kind: "amonestacion",
				asambleaActaId: undefined,
				amountMinor: undefined,
				monthlyDuesMinor: undefined,
			}),
			CONSEJO,
			PACK,
			CAL,
		);
		if (!d.ok) throw new Error(d.code);
		const late = at(later(9), 9);
		expect(
			appeal(d.value, { filedAt: late, grounds: "tarde" }, AFECTADO),
		).toEqual({ ok: false, code: "appeal_window_closed" });
	});
});

describe("RN-5 / RN-6 / RN-9: notice, contact window, and who acts", () => {
	test("a notice to another unit is refused", () => {
		const r = notify(
			opened(),
			{
				recipientUnitId: "3001",
				facts: "x",
				norm: "y",
				deliveredAt: at(MONDAY, 9),
			},
			ADMIN,
			PACK,
			CAL,
		);
		expect(r).toEqual({ ok: false, code: "recipient_not_affected" });
	});

	test("a notice whose delivery falls at night is refused", () => {
		const r = notify(
			opened(),
			{
				recipientUnitId: "2001",
				facts: "x",
				norm: "y",
				deliveredAt: at(MONDAY, 22),
			},
			ADMIN,
			PACK,
			CAL,
		);
		expect(r).toEqual({ ok: false, code: "outside_contact_window" });
	});

	test("the descargos deadline is counted from the snapshot, not from a code constant", () => {
		const short = openCase(
			{
				id: "c2",
				coPropertyId: "co-a",
				affectedUnitId: "2001",
				origin: "manual",
				typeCode: "X",
				terms: { descargosBusinessDays: 1, appealBusinessDays: 1 },
				openedAt: at(MONDAY, 8),
			},
			ADMIN,
			PACK,
		);
		if (!short.ok) throw new Error(short.code);
		const n = notify(
			short.value,
			{
				recipientUnitId: "2001",
				facts: "x",
				norm: "y",
				deliveredAt: at(MONDAY, 9),
			},
			ADMIN,
			PACK,
			CAL,
		);
		if (!n.ok) throw new Error(n.code);
		expect(n.value.notice?.descargosDeadline).toEqual(endOf(later(1)));
		expect(n.value.notice?.descargosDeadline).not.toEqual(endOf(later(3)));
	});

	test("a case without configured terms cannot be opened", () => {
		const r = openCase(
			{
				id: "c3",
				coPropertyId: "co-a",
				affectedUnitId: "2001",
				origin: "manual",
				typeCode: "X",
				terms: { descargosBusinessDays: 0, appealBusinessDays: 2 },
				openedAt: at(MONDAY, 8),
			},
			ADMIN,
			PACK,
		);
		expect(r).toEqual({ ok: false, code: "terms_not_configured" });
	});

	test("a PQRS-origin case needs its radicado", () => {
		const r = openCase(
			{
				id: "c4",
				coPropertyId: "co-a",
				affectedUnitId: "2001",
				origin: "pqrs",
				typeCode: "PQRS-DEN",
				terms: TERMS,
				openedAt: at(MONDAY, 8),
			},
			ADMIN,
			PACK,
		);
		expect(r).toEqual({ ok: false, code: "origin_ref_required" });
	});

	test("portería reports facts but cannot open a case", () => {
		const r = openCase(
			{
				id: "c5",
				coPropertyId: "co-a",
				affectedUnitId: "2001",
				origin: "porteria",
				typeCode: "X",
				terms: TERMS,
				openedAt: at(MONDAY, 8),
			},
			PORTERIA,
			PACK,
		);
		expect(r).toEqual({ ok: false, code: "forbidden" });
	});

	test("the admin cannot decide a sanction, only the consejo can", () => {
		expect(
			decide(
				inCommittee(PACK, "amonestacion"),
				decision({ kind: "amonestacion" }),
				ADMIN,
				PACK,
				CAL,
			),
		).toEqual({ ok: false, code: "forbidden" });
	});

	test("the committee cannot decide: it only recommends (RN-8)", () => {
		expect(
			decide(inCommittee(), decision(), PRESIDENTE, PACK_WITH_CAP, CAL),
		).toEqual({ ok: false, code: "forbidden" });
	});

	test("another unit cannot file descargos for the affected unit", () => {
		expect(
			submitDescargos(
				notified(),
				{ text: "x", attachmentRefs: [], submittedAt: at(MONDAY, 10) },
				OTHER_UNIT,
			),
		).toEqual({ ok: false, code: "forbidden" });
	});

	test("descargos after the deadline are refused", () => {
		expect(
			submitDescargos(
				notified(),
				{ text: "x", attachmentRefs: [], submittedAt: at(later(4), 9) },
				AFECTADO,
			),
		).toEqual({ ok: false, code: "descargos_window_closed" });
	});
});

describe("M7 no-show hook (M7 RN-12, Q-4 provisional)", () => {
	const ended = {
		id: "res-1",
		unitId: "2001",
		status: "confirmed" as const,
		endsAt: new Date(Date.now() - 3_600_000),
		attended: false,
	};

	test("nothing is drafted while the reglamento has not enabled the penalty", () => {
		expect(
			noShowCaseDraft(ended, { penaltyEnabled: false }, new Date()),
		).toEqual({ ok: false, code: "no_show_penalty_disabled" });
	});

	test("an attended reservation is never a no-show", () => {
		expect(
			noShowCaseDraft(
				{ ...ended, attended: true },
				{ penaltyEnabled: true },
				new Date(),
			),
		).toEqual({ ok: false, code: "reservation_not_no_show" });
	});

	test("unknown attendance is never a no-show", () => {
		expect(
			noShowCaseDraft(
				{ ...ended, attended: null },
				{ penaltyEnabled: true },
				new Date(),
			),
		).toEqual({ ok: false, code: "reservation_not_no_show" });
	});

	test("a reservation that has not ended yet is not a no-show", () => {
		expect(
			noShowCaseDraft(
				{ ...ended, endsAt: new Date(Date.now() + 3_600_000) },
				{ penaltyEnabled: true },
				new Date(),
			),
		).toEqual({ ok: false, code: "reservation_not_no_show" });
	});

	test("a cancelled reservation is not a no-show", () => {
		expect(
			noShowCaseDraft(
				{ ...ended, status: "cancelled" },
				{ penaltyEnabled: true },
				new Date(),
			),
		).toEqual({ ok: false, code: "reservation_not_no_show" });
	});

	test("an ended, confirmed, unattended reservation yields a draft for admin triage, not a sanction", () => {
		expect(
			noShowCaseDraft(ended, { penaltyEnabled: true }, new Date()),
		).toEqual({
			ok: true,
			value: {
				origin: "reserva",
				originRef: "res-1",
				affectedUnitId: "2001",
				typeCode: "NO_SHOW",
			},
		});
	});
});
