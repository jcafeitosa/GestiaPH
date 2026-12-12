// M25 use cases over the repository port (in-memory adapter). Covers the full flow, the audit trail, cross-
// coproperty isolation, optimistic saves, and that a refused step leaves state and audit untouched.
import { describe, expect, test } from "bun:test";
import {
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
import type { Actor } from "./convivencia-policy.ts";
import {
	type ConvivenciaCaseRepository,
	createInMemoryCaseRepository,
} from "./convivencia-repository.ts";
import { createConvivenciaService } from "./convivencia-service.ts";

const OFFSET = -5 * 60;
const PACK_WITH_CAP: CountryPack = {
	...CO_CONVIVENCIA_PACK,
	maxFineMonthlyDues: 5,
};
const TERMS = { descargosBusinessDays: 3, appealBusinessDays: 2 };
const A = "coproperty-a";
const B = "coproperty-b";

const ADMIN: Actor = { role: "admin_ph" };
const PRESIDENTE: Actor = { role: "comite_presidente" };
const CONSEJO: Actor = { role: "consejo" };
const AFECTADO: Actor = { role: "afectado", unitId: "2001" };

function nextWeekday(wd: number): string {
	let day = dayKeyOf(new Date(), OFFSET);
	do day = shiftDay(day, 1);
	while (weekdayOf(day) !== wd);
	return day;
}
const MONDAY = nextWeekday(1);
const later = (n: number) => shiftDay(MONDAY, n);
const at = (day: string, hour: number) => instantAt(day, hour * 60, OFFSET);

function harness(
	repo: ConvivenciaCaseRepository = createInMemoryCaseRepository(),
	pack: CountryPack = PACK_WITH_CAP,
) {
	let now = at(MONDAY, 8);
	let n = 0;
	const service = createConvivenciaService({
		repo,
		calendar: createCalendar([]),
		pack,
		clock: () => now,
		newId: () => `case-${++n}`,
	});
	return { service, repo, setNow: (d: Date) => (now = d) };
}

async function openAndNotify(h: ReturnType<typeof harness>, coPropertyId = A) {
	const opened = await h.service.openCase(coPropertyId, ADMIN, {
		affectedUnitId: "2001",
		origin: "manual",
		typeCode: "RUIDO",
		terms: TERMS,
	});
	if (!opened.ok) throw new Error(opened.code);
	const id = opened.value.id;
	h.setNow(at(MONDAY, 9));
	const notice = await h.service.notify(coPropertyId, id, ADMIN, {
		recipientUnitId: "2001",
		facts: "Ruido",
		norm: "Reglamento art. 5",
		deliveredAt: at(MONDAY, 9),
	});
	if (!notice.ok) throw new Error(notice.code);
	return id;
}

describe("M25 service: full flow", () => {
	test("an amonestacion runs open -> notify -> descargos -> committee -> decide -> appeal -> resolve, with one audit row per step", async () => {
		const h = harness();
		const id = await openAndNotify(h);
		h.setNow(at(later(1), 9));
		expect(
			(
				await h.service.submitDescargos(A, id, AFECTADO, {
					text: "No fue mi unidad",
					attachmentRefs: ["doc-1"],
					submittedAt: at(later(1), 9),
				})
			).ok,
		).toBe(true);
		expect(
			(
				await h.service.recordCommittee(A, id, PRESIDENTE, {
					actId: "acta-c1",
					recordedAt: at(later(1), 15),
					recommendation: "amonestacion",
				})
			).ok,
		).toBe(true);
		h.setNow(at(later(1), 16));
		const decided = await h.service.decide(A, id, CONSEJO, {
			kind: "amonestacion",
			motivation: "Probado",
			decidedAt: at(later(1), 16),
			noticeDeliveredAt: at(later(1), 16),
		});
		expect(decided.ok).toBe(true);
		expect(
			(
				await h.service.appeal(A, id, AFECTADO, {
					filedAt: at(later(2), 9),
					grounds: "Revisión",
				})
			).ok,
		).toBe(true);
		const resolved = await h.service.resolveAppeal(A, id, CONSEJO, {
			decidedAt: at(later(2), 15),
			result: "confirm",
			motivation: "Se confirma",
		});
		expect(resolved).toMatchObject({
			ok: true,
			value: { status: "closed", outcome: "sanctioned", version: 7 },
		});

		const events = await h.service.events(A, id);
		expect(events.map((e) => e.action)).toEqual([
			"open",
			"notify",
			"submit_descargos",
			"record_committee",
			"decide",
			"appeal",
			"resolve_appeal",
		]);
		expect(events.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5, 6, 7]);
	});

	test("a fine is refused without the asamblea acta, and nothing is saved or audited", async () => {
		const h = harness();
		const id = await openAndNotify(h);
		h.setNow(at(later(4), 9));
		await h.service.recordCommittee(A, id, PRESIDENTE, {
			actId: "acta-c1",
			recordedAt: at(later(4), 9),
			recommendation: "multa",
		});
		const r = await h.service.decide(A, id, CONSEJO, {
			kind: "multa",
			motivation: "Probado",
			decidedAt: at(later(4), 10),
			noticeDeliveredAt: at(later(4), 10),
			amountMinor: 100n,
			monthlyDuesMinor: 1000n,
		});
		expect(r).toEqual({
			ok: false,
			code: "due_process_incomplete",
			missing: ["fine_asamblea_acta"],
		});
		const stored = await h.service.events(A, id);
		expect(stored.map((e) => e.action)).toEqual([
			"open",
			"notify",
			"record_committee",
		]);
		expect(await h.service.fineChargeProposal(A, id)).toEqual({
			ok: false,
			code: "not_closed_sanctioned",
		});
	});
});

describe("M25 service: isolation and persistence", () => {
	test("another coproperty cannot see, decide, or audit a case (reported as not found)", async () => {
		const h = harness();
		const id = await openAndNotify(h, A);
		expect(await h.service.events(B, id)).toEqual([]);
		expect(
			await h.service.decide(B, id, CONSEJO, {
				kind: "amonestacion",
				motivation: "x",
				decidedAt: at(later(4), 10),
				noticeDeliveredAt: at(later(4), 10),
			}),
		).toEqual({ ok: false, code: "not_found" });
		expect(await h.service.fineChargeProposal(B, id)).toEqual({
			ok: false,
			code: "not_found",
		});
	});

	test("the audit log is append-only: rows are frozen and the port exposes no update or delete", async () => {
		const h = harness();
		const id = await openAndNotify(h);
		const events = await h.service.events(A, id);
		expect(events.length).toBeGreaterThan(0);
		expect(Object.isFrozen(events[0])).toBe(true);
		expect(Object.keys(h.repo).sort()).toEqual([
			"appendEvent",
			"get",
			"insert",
			"listEvents",
			"replace",
		]);
	});

	test("a save that loses the optimistic version check changes nothing and writes no audit row", async () => {
		const base = createInMemoryCaseRepository();
		const h = harness(base);
		const id = await openAndNotify(h);
		const before = await h.service.events(A, id);
		const losing = harness({ ...base, replace: async () => false });
		losing.setNow(at(later(1), 9));
		const r = await losing.service.recordCommittee(A, id, PRESIDENTE, {
			actId: "acta-1",
			recordedAt: at(later(4), 9),
			recommendation: "amonestacion",
		});
		expect(r).toEqual({ ok: false, code: "version_conflict" });
		expect(await h.service.events(A, id)).toEqual(before);
	});
});
