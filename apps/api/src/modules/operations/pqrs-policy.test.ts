// M5 PQRS pure rules: deadline calendar, escalation plan, read/change/answer rules, event payloads.
// No database. Expected dates are fixed historical inputs and outputs worked out from the Colombian
// holiday rules (Ley 51 de 1983), not computed from "now".
import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
	addBusinessDays,
	bogotaDateIso,
	COLOMBIA_CALENDAR,
	canAuthorFinalResponse,
	canChangePqrsStatus,
	canCreatePqrs,
	canNotifyRequester,
	canReadPqrs,
	colombiaHolidays,
	dueDateForCase,
	easterSundayIso,
	planPqrsEscalation,
	pqrsCaseCreatedPayload,
	pqrsReadScope,
	pqrsStatusChangedPayload,
	requiresRequesterLink,
	storedRoutedTo,
	validateResponseDays,
} from "./pqrs-policy.ts";

const NO_HOLIDAYS = { isHoliday: () => false };

describe("easter and Colombian holidays", () => {
	test("Easter Sunday matches the known dates", () => {
		expect(easterSundayIso(2024)).toBe("2024-03-31");
		expect(easterSundayIso(2025)).toBe("2025-04-20");
		expect(easterSundayIso(2026)).toBe("2026-04-05");
		expect(easterSundayIso(2027)).toBe("2027-03-28");
	});

	test("2026 has 18 holidays with the moved Ley Emiliani and Easter-based dates", () => {
		const h = colombiaHolidays(2026);
		expect(h.size).toBe(18);
		// Fixed: Ano Nuevo, Dia del Trabajo, Independencia, Batalla de Boyaca, Inmaculada, Navidad.
		for (const d of [
			"2026-01-01",
			"2026-05-01",
			"2026-07-20",
			"2026-08-07",
			"2026-12-08",
			"2026-12-25",
		]) {
			expect(h.has(d)).toBe(true);
		}
		// Jueves and Viernes Santo are not moved.
		expect(h.has("2026-04-02")).toBe(true);
		expect(h.has("2026-04-03")).toBe(true);
		// Ley Emiliani: Reyes (Tue 6 Jan) to Monday 12; San Jose (Thu 19 Mar) to Monday 23; Asuncion (Sat 15 Aug)
		// to Monday 17; Todos los Santos (Sun 1 Nov) to Monday 2; Cartagena (Wed 11 Nov) to Monday 16.
		expect(h.has("2026-01-12")).toBe(true);
		expect(h.has("2026-03-23")).toBe(true);
		expect(h.has("2026-08-17")).toBe(true);
		expect(h.has("2026-11-02")).toBe(true);
		expect(h.has("2026-11-16")).toBe(true);
		// Monday holidays stay on their date (San Pedro y San Pablo 29 Jun, Raza 12 Oct).
		expect(h.has("2026-06-29")).toBe(true);
		expect(h.has("2026-10-12")).toBe(true);
		// Easter-based moved Mondays: Ascension 18 May, Corpus Christi 8 Jun, Sagrado Corazon 15 Jun.
		expect(h.has("2026-05-18")).toBe(true);
		expect(h.has("2026-06-08")).toBe(true);
		expect(h.has("2026-06-15")).toBe(true);
	});

	test("2025 Easter-based holidays fall on the known Mondays", () => {
		const h = colombiaHolidays(2025);
		expect(h.has("2025-06-02")).toBe(true); // Ascension
		expect(h.has("2025-06-23")).toBe(true); // Corpus Christi
		expect(h.has("2025-06-30")).toBe(true); // Sagrado Corazon
	});

	test("a non-holiday weekday is a business day and a weekend day is not", () => {
		expect(COLOMBIA_CALENDAR.isHoliday("2026-03-18")).toBe(false);
		expect(COLOMBIA_CALENDAR.isHoliday("2026-03-23")).toBe(true);
	});
});

describe("business-day counting", () => {
	test("counts from the day after receipt, skipping weekends and holidays", () => {
		// Wed 18 Mar 2026. Business days: 19, 20, 24, 25, 26, 27, 30, 31, 1 Apr, 6, 7, 8, 9, 10, 13 (23 Mar holiday,
		// 2-3 Apr holidays, 4-5 Apr weekend). The 15th business day is Mon 13 Apr.
		expect(addBusinessDays("2026-03-18", 15, COLOMBIA_CALENDAR)).toBe(
			"2026-04-13",
		);
	});

	test("a receipt on Saturday counts Monday only if it is not a holiday (Ascension 18 May 2026)", () => {
		// Sat 16 May 2026: Mon 18 is Ascension, so one business day later is Tue 19 May.
		expect(addBusinessDays("2026-05-16", 1, COLOMBIA_CALENDAR)).toBe(
			"2026-05-19",
		);
	});

	test("the calendar is injected: without holidays the 23 Mar holiday does not move the date", () => {
		expect(addBusinessDays("2026-03-18", 3, NO_HOLIDAYS)).toBe("2026-03-23");
		expect(addBusinessDays("2026-03-18", 3, COLOMBIA_CALENDAR)).toBe(
			"2026-03-24",
		);
	});

	test("the count crosses the year boundary using the next year's holidays", () => {
		// Thu 31 Dec 2026: 1 Jan 2027 is a holiday (Friday), 2-3 Jan weekend, Mon 4 Jan is the first business day.
		expect(addBusinessDays("2026-12-31", 1, COLOMBIA_CALENDAR)).toBe(
			"2027-01-04",
		);
	});
});

describe("local time for the deadline (America/Bogota)", () => {
	test("a receipt at 23:30 local time is counted from the local day, not the UTC day", () => {
		// 2026-03-18 23:30 in Bogota (UTC-5) is 2026-03-19 04:30 UTC.
		const received = new Date("2026-03-18T23:30:00-05:00");
		expect(bogotaDateIso(received)).toBe("2026-03-18");
		// One business day after the local receipt date (Wed 18) is Thu 19 Mar. A UTC-date bug gives Fri 20.
		expect(
			dueDateForCase({ receivedAt: received, responseDaysBusiness: 1 }),
		).toEqual({
			ok: true,
			dueDate: "2026-03-19",
		});
	});

	test("a receipt at 00:30 local time is still the same local day", () => {
		const received = new Date("2026-03-19T00:30:00-05:00");
		expect(bogotaDateIso(received)).toBe("2026-03-19");
	});

	test("an invalid instant is rejected by the date helper", () => {
		expect(() => bogotaDateIso(new Date("not a date"))).toThrow(RangeError);
	});
});

describe("response days (RN-7, D-5)", () => {
	test.each([0, -1, 1.5, Number.NaN, "15", null, undefined])(
		"%p is not a valid response_days_business",
		(value) => {
			expect(validateResponseDays(value)).toEqual({
				ok: false,
				code: "response_days_invalid",
			});
			expect(
				dueDateForCase({
					receivedAt: new Date("2026-03-18T12:00:00-05:00"),
					responseDaysBusiness: value as number,
				}),
			).toEqual({ ok: false, code: "response_days_invalid" });
		},
	);

	test("1 is the smallest valid value", () => {
		expect(validateResponseDays(1)).toEqual({ ok: true });
	});
});

describe("escalation plan (RN-3, RN-4, D-1, D-2, D-3)", () => {
	test("PQRS-DEN keeps the radicado in M5 with an M25 expediente linked (D-1)", () => {
		const plan = planPqrsEscalation({
			typeCode: "PQRS-DEN",
			subject: "Ruido constante del vecino",
		});
		expect(plan).toEqual({
			radicadoModule: "M5",
			routedTo: "M25",
			linkedModules: ["M25"],
			workOrder: null,
		});
		expect(storedRoutedTo(plan)).toBe("M5");
	});

	test("ordinary petitions stay in M5 without links", () => {
		const plan = planPqrsEscalation({
			typeCode: "PQRS-PET",
			subject: "Solicitud de paz y salvo",
		});
		expect(plan.routedTo).toBe("M5");
		expect(plan.linkedModules).toEqual([]);
		expect(storedRoutedTo(plan)).toBe("M5");
	});

	test("PQRS-ACC, PQRS-PAG, PQRS-ASM and PQRS-DAT keep M5 with their links (D-3)", () => {
		const subject = "Consulta sobre el caso";
		expect(
			planPqrsEscalation({ typeCode: "PQRS-ACC", subject }).linkedModules,
		).toEqual(["M3", "M4"]);
		expect(
			planPqrsEscalation({ typeCode: "PQRS-PAG", subject }).linkedModules,
		).toEqual(["M8", "M9"]);
		expect(
			planPqrsEscalation({ typeCode: "PQRS-ASM", subject }).linkedModules,
		).toEqual(["M10"]);
		expect(
			planPqrsEscalation({ typeCode: "PQRS-DAT", subject }).linkedModules,
		).toEqual(["M34"]);
		expect(planPqrsEscalation({ typeCode: "PQRS-ACC", subject }).routedTo).toBe(
			"M5",
		);
	});

	test("a maintenance subject opens an M11 work order linked to the case and keeps the M5 radicado (D-2)", () => {
		const plan = planPqrsEscalation({
			typeCode: "PQRS-PET",
			subject: "Filtración de agua en ascensor 1",
		});
		expect(plan.radicadoModule).toBe("M5");
		expect(plan.routedTo).toBe("M5");
		expect(plan.workOrder).toEqual({ module: "M11", sourcePqrsId: true });
		// D-2: the single routed_to column keeps the M5 radicado; the OT (M11) is linked by source_pqrs_id.
		expect(storedRoutedTo(plan)).toBe("M5");
	});

	test("a maintenance subject on a PQRS-DEN keeps M25 as the routed destination of the case", () => {
		const plan = planPqrsEscalation({
			typeCode: "PQRS-DEN",
			subject: "Fuga de gas en el piso 3",
		});
		expect(plan.routedTo).toBe("M25");
		expect(plan.workOrder).not.toBeNull();
	});

	test("'gas' inside 'gastos' does not open a work order", () => {
		const plan = planPqrsEscalation({
			typeCode: "PQRS-PET",
			subject: "Cuestiono los gastos de administración",
		});
		expect(plan.workOrder).toBeNull();
		expect(storedRoutedTo(plan)).toBe("M5");
	});
});

describe("read and change rules (section 3, D-4)", () => {
	const ALPHA = "00000000-0000-4000-8000-000000000001";
	const ZETA = "00000000-0000-4000-8000-000000000006";

	test("scope: administration and the council see all cases; residents see their own; others none", () => {
		for (const role of [
			Role.ADMIN_PH,
			Role.STAFF,
			Role.PRESIDENTE_CONSEJO,
			Role.CONSEJERO,
		]) {
			expect(pqrsReadScope([role])).toBe("all");
		}
		for (const role of [Role.RESIDENTE, Role.COPROPIETARIO]) {
			expect(pqrsReadScope([role])).toBe("own");
		}
		for (const role of [Role.PORTERIA, Role.DIRECTOR, "accountant"]) {
			expect(pqrsReadScope([role])).toBe("none");
		}
	});

	test("a resident with an additional council role reads all cases", () => {
		expect(pqrsReadScope([Role.RESIDENTE, Role.CONSEJERO])).toBe("all");
	});

	test("a resident reads a case only when they are its requester (D-4)", () => {
		expect(canReadPqrs([Role.RESIDENTE], ZETA, ZETA)).toBe(true);
		expect(canReadPqrs([Role.RESIDENTE], ZETA, ALPHA)).toBe(false);
	});

	test("a resident cannot read an anonymous case or a case without a requester link", () => {
		expect(canReadPqrs([Role.RESIDENTE], ZETA, null)).toBe(false);
	});

	test("administration reads any case, with or without a requester", () => {
		expect(canReadPqrs([Role.ADMIN_PH], ALPHA, null)).toBe(true);
		expect(canReadPqrs([Role.CONSEJERO], ALPHA, ZETA)).toBe(true);
	});

	test("creation is for administration, residents and copropietarios only", () => {
		expect(canCreatePqrs([Role.ADMIN_PH])).toBe(true);
		expect(canCreatePqrs([Role.RESIDENTE])).toBe(true);
		expect(canCreatePqrs([Role.COPROPIETARIO])).toBe(true);
		expect(canCreatePqrs([Role.STAFF])).toBe(false);
		expect(canCreatePqrs([Role.CONSEJERO])).toBe(false);
	});

	test("status change is for administration and staff only", () => {
		expect(canChangePqrsStatus([Role.ADMIN_PH])).toBe(true);
		expect(canChangePqrsStatus([Role.STAFF])).toBe(true);
		expect(canChangePqrsStatus([Role.CONSEJERO])).toBe(false);
		expect(canChangePqrsStatus([Role.RESIDENTE])).toBe(false);
	});
});

describe("final answers (RN-8, D-12)", () => {
	test("a human admin_ph may author the final answer", () => {
		expect(
			canAuthorFinalResponse({ kind: "human", roles: [Role.ADMIN_PH] }),
		).toEqual({ ok: true });
	});

	test("an agent may never author the final answer, whatever its approval state", () => {
		expect(
			canAuthorFinalResponse({ kind: "agent", agentId: "pqrs-router" }),
		).toEqual({
			ok: false,
			code: "agent_author",
		});
	});

	test("a human without admin_ph may not author the final answer", () => {
		expect(
			canAuthorFinalResponse({ kind: "human", roles: [Role.STAFF] }),
		).toEqual({
			ok: false,
			code: "forbidden_role",
		});
	});
});

describe("anonymous and identified requesters", () => {
	test("only an identified case needs a requester link", () => {
		expect(requiresRequesterLink("identified")).toBe(true);
		expect(requiresRequesterLink("anonymous")).toBe(false);
	});

	test("an anonymous case never notifies the requester, even with a channel", () => {
		expect(canNotifyRequester("anonymous", true)).toBe(false);
	});

	test("an identified case notifies only when an operative channel exists", () => {
		expect(canNotifyRequester("identified", true)).toBe(true);
		expect(canNotifyRequester("identified", false)).toBe(false);
	});
});

describe("event payloads (section 7, ADR-020)", () => {
	const row = {
		id: "pqrs-007",
		coproperty_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
		radicado_number: 7,
		type_code: "PQRS-QUE",
		routed_to: "M5" as const,
	};

	test("pqrs.case.created.v1 carries identifiers and routing only, never the subject", () => {
		const payload = pqrsCaseCreatedPayload(
			row,
			new Date("2026-03-18T17:00:00Z"),
		);
		expect(Object.keys(payload).sort()).toEqual(
			[
				"coproperty_id",
				"occurred_at",
				"pqrs_id",
				"radicado_number",
				"routed_to",
				"type_code",
			].sort(),
		);
		expect(payload.occurred_at).toBe("2026-03-18T17:00:00.000Z");
		expect(JSON.stringify(payload)).not.toContain("subject");
	});

	test("pqrs.case.status_changed.v1 carries the transition and the actor id only", () => {
		const payload = pqrsStatusChangedPayload({
			pqrsId: "pqrs-007",
			copropertyId: row.coproperty_id,
			fromStatus: "open",
			toStatus: "in_progress",
			actorUserId: "00000000-0000-4000-8000-000000000001",
		});
		expect(payload).toEqual({
			pqrs_id: "pqrs-007",
			coproperty_id: row.coproperty_id,
			from_status: "open",
			to_status: "in_progress",
			actor: "00000000-0000-4000-8000-000000000001",
		});
	});
});
