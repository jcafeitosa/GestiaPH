// M5 PQRS domain rules as pure functions. No database, no clock: callers pass the instant of receipt.
// Spec: docs/specs/modulos/M5-pqrs.md (RN-1 to RN-10, D-1 to D-14, section 7 for event payloads).
//
// Marker legend used in this file:
// - [DECIDIDO-CEO 2026-12-10, revogavel]: decision taken with the recommendation of the spec (section 11).
//   Changing it is a product decision; the marker says where it lives.
// - [RESOLVIDO-PROVISORIO, revisao juridica pendente]: legal research note with its source. It is NOT legal
//   advice and does not close gate G-LEGAL-PQRS (matriz checklist L2 stays with the asesor).

import { Role } from "../../auth/roles.ts";
import {
	type RoutedModule,
	routeForPqrsType,
	suggestsWorkOrderFromSubject,
} from "./routing.ts";

export type PolicyResult = { ok: true } | { ok: false; code: PqrsPolicyError };

export type PqrsPolicyError =
	| "response_days_invalid"
	| "agent_author"
	| "forbidden_role";

// ---------------------------------------------------------------------------------------------------------
// Response deadline (RN-7, D-5). Business days, Colombia calendar injected, local time America/Bogota.
// ---------------------------------------------------------------------------------------------------------

/** Injectable holiday calendar. Tests pass their own; production passes COLOMBIA_CALENDAR. */
export type HolidayCalendar = { isHoliday(isoDate: string): boolean };

const MS_PER_DAY = 86_400_000;
// Colombia has had a fixed UTC-5 offset without daylight saving since 1993.
const BOGOTA_OFFSET_MS = -5 * 3_600_000;

function isoToUtcMs(isoDate: string): number {
	const [y, m, d] = isoDate.split("-").map(Number) as [number, number, number];
	return Date.UTC(y, m - 1, d);
}

function utcMsToIso(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

export function addDaysIso(isoDate: string, days: number): string {
	return utcMsToIso(isoToUtcMs(isoDate) + days * MS_PER_DAY);
}

/** 0 = Sunday ... 6 = Saturday. */
export function weekdayIso(isoDate: string): number {
	return new Date(isoToUtcMs(isoDate)).getUTCDay();
}

/** Local calendar date in Bogota for an instant. A case received at 23:30 local is still that day. */
export function bogotaDateIso(instant: Date): string {
	const ms = instant.getTime();
	if (!Number.isFinite(ms)) throw new RangeError("invalid instant");
	return utcMsToIso(ms + BOGOTA_OFFSET_MS);
}

/** Anonymous Gregorian algorithm (Meeus/Jones/Butcher). */
export function easterSundayIso(year: number): string {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = ((h + l - 7 * m + 114) % 31) + 1;
	return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Monday on or after the given date. Used for the Ley Emiliani rule (holidays moved to the next Monday). */
function mondayOnOrAfter(isoDate: string): string {
	const weekday = weekdayIso(isoDate);
	return addDaysIso(isoDate, (1 - weekday + 7) % 7);
}

const COLOMBIA_FIXED_HOLIDAYS: ReadonlyArray<readonly [number, number]> = [
	[1, 1], // Ano Nuevo
	[5, 1], // Dia del Trabajo
	[7, 20], // Independencia
	[8, 7], // Batalla de Boyaca
	[12, 8], // Inmaculada Concepcion
	[12, 25], // Navidad
];

const COLOMBIA_EMILIANI_HOLIDAYS: ReadonlyArray<readonly [number, number]> = [
	[1, 6], // Reyes Magos
	[3, 19], // San Jose
	[6, 29], // San Pedro y San Pablo
	[8, 15], // Asuncion de la Virgen
	[10, 12], // Dia de la Raza
	[11, 1], // Todos los Santos
	[11, 11], // Independencia de Cartagena
];

const colombiaHolidayCache = new Map<number, ReadonlySet<string>>();

/**
 * Colombian national holidays for one year (18 per year). [RESOLVIDO-PROVISORIO, revisao juridica pendente]
 * Source: Ley 51 de 1983 (holiday list and the moving rule) and Ley 35 de 1982; Easter-based holidays
 * computed from the Gregorian Easter Sunday. Holy Thursday and Good Friday are not moved; Ascension,
 * Corpus Christi and Sagrado Corazon move to the following Monday. The asesor confirms the list (Q-5).
 */
export function colombiaHolidays(year: number): ReadonlySet<string> {
	const cached = colombiaHolidayCache.get(year);
	if (cached) return cached;
	const holidays = new Set<string>();
	for (const [month, day] of COLOMBIA_FIXED_HOLIDAYS) {
		holidays.add(
			`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
		);
	}
	for (const [month, day] of COLOMBIA_EMILIANI_HOLIDAYS) {
		const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
		holidays.add(mondayOnOrAfter(iso));
	}
	const easter = easterSundayIso(year);
	holidays.add(addDaysIso(easter, -3)); // Jueves Santo
	holidays.add(addDaysIso(easter, -2)); // Viernes Santo
	holidays.add(mondayOnOrAfter(addDaysIso(easter, 39))); // Ascension (Thursday, moved)
	holidays.add(mondayOnOrAfter(addDaysIso(easter, 60))); // Corpus Christi (Thursday, moved)
	holidays.add(mondayOnOrAfter(addDaysIso(easter, 68))); // Sagrado Corazon (Friday, moved)
	colombiaHolidayCache.set(year, holidays);
	return holidays;
}

export const COLOMBIA_CALENDAR: HolidayCalendar = {
	isHoliday: (isoDate) =>
		colombiaHolidays(Number(isoDate.slice(0, 4))).has(isoDate),
};

export function isBusinessDay(
	isoDate: string,
	calendar: HolidayCalendar,
): boolean {
	const weekday = weekdayIso(isoDate);
	return weekday !== 0 && weekday !== 6 && !calendar.isHoliday(isoDate);
}

/**
 * The n-th business day counted after the receipt date (the receipt day itself is not counted).
 * [RESOLVIDO-PROVISORIO, revisao juridica pendente] Ley 1755 de 2015 art. 14 counts the term "a partir de
 * su recepcion" in "dias siguientes"; the business-day reading is the one the matriz uses (D-5) and it is
 * not confirmed by the asesor. Keep the unit configurable until the asesor decides.
 */
export function addBusinessDays(
	startIso: string,
	businessDays: number,
	calendar: HolidayCalendar,
): string {
	let current = startIso;
	let remaining = businessDays;
	while (remaining > 0) {
		current = addDaysIso(current, 1);
		if (isBusinessDay(current, calendar)) remaining -= 1;
	}
	return current;
}

/** RN-7: response_days_business is an integer of at least 1 (validated before any computation). */
export function validateResponseDays(value: unknown): PolicyResult {
	if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
		return { ok: false, code: "response_days_invalid" };
	}
	return { ok: true };
}

export type DueDateResult =
	| { ok: true; dueDate: string }
	| { ok: false; code: "response_days_invalid" };

/**
 * Due date for a case received at `receivedAt`, counting `responseDaysBusiness` business days from the local
 * (Bogota) receipt date. `responseDaysBusiness` must be the value snapshotted on the case at creation (RN-7, T-7).
 * The result is for internal tracking only; no API response exposes it until the matriz is approved (C-2).
 */
export function dueDateForCase(input: {
	receivedAt: Date;
	responseDaysBusiness: number;
	calendar?: HolidayCalendar;
}): DueDateResult {
	if (!validateResponseDays(input.responseDaysBusiness).ok)
		return { ok: false, code: "response_days_invalid" };
	const calendar = input.calendar ?? COLOMBIA_CALENDAR;
	const receivedOn = bogotaDateIso(input.receivedAt);
	return {
		ok: true,
		dueDate: addBusinessDays(receivedOn, input.responseDaysBusiness, calendar),
	};
}

// ---------------------------------------------------------------------------------------------------------
// Escalation (RN-3, RN-4, D-1, D-2, D-3). The stored row is always the M5 radicado.
// ---------------------------------------------------------------------------------------------------------

export type EscalationPlan = {
	/** Every case gets its radicado in M5 (D-1: a PQRS-DEN keeps a copy of the radicado in M5). */
	radicadoModule: "M5";
	/** Destination of the case by type (M25 for PQRS-DEN, M5 otherwise). */
	routedTo: RoutedModule;
	/** Secondary links by type, from the enrutamiento source. Not persisted: no column yet. */
	linkedModules: readonly ("M3" | "M8" | "M9" | "M10" | "M34")[];
	/** Maintenance keywords open a work order in M11 with source_pqrs_id (D-2). */
	workOrder: null | { module: "M11"; sourcePqrsId: true };
};

const LINKED_MODULES_BY_TYPE: Readonly<
	Record<string, EscalationPlan["linkedModules"]>
> = {
	"PQRS-DEN": ["M25"],
	"PQRS-ACC": ["M3", "M4"],
	"PQRS-PAG": ["M8", "M9"],
	"PQRS-ASM": ["M10"],
	"PQRS-DAT": ["M34"],
};

/**
 * Plan for one case, from its normalized type code and subject.
 * [DECIDIDO-CEO 2026-12-10, revogavel] D-1: PQRS-DEN goes to M25 with the radicado copy in M5
 * (enrutamiento source, "Copia radicado M5").
 * [DECIDIDO-CEO 2026-12-10, revogavel] D-2: a maintenance subject opens an M11 work order linked to the
 * radicado (source_pqrs_id) and does not move the M5 case; see storedRoutedTo for the transitional storage.
 * [DECIDIDO-CEO 2026-12-10, revogavel] D-3: PQRS-ACC and PQRS-PAG stay in M5 with links to M3, M8 and M9
 * (enrutamiento source, status accepted), not a routing to those modules.
 */
export function planPqrsEscalation(input: {
	typeCode: string;
	subject: string;
}): EscalationPlan {
	const routedTo = routeForPqrsType(input.typeCode);
	return {
		radicadoModule: "M5",
		routedTo,
		linkedModules: LINKED_MODULES_BY_TYPE[input.typeCode] ?? [],
		workOrder: suggestsWorkOrderFromSubject(input.subject)
			? { module: "M11", sourcePqrsId: true }
			: null,
	};
}

/**
 * Value for the single `routed_to` column. Transitional: the spec (D-2) keeps the M5 case and links the OT,
 * but the column holds one module, and the e2 slice test (e2-operations-slice.test.ts) pins
 * `routed_to = M11` for maintenance subjects. Until a migration adds the link column and that test is
 * updated, a work order takes the column, as it does at HEAD.
 */
export function storedRoutedTo(plan: EscalationPlan): RoutedModule {
	return plan.workOrder ? plan.workOrder.module : plan.radicadoModule;
}

// ---------------------------------------------------------------------------------------------------------
// Who may read and change (section 3 of the spec, D-4).
// ---------------------------------------------------------------------------------------------------------

const ALL_CASES_ROLES: readonly string[] = [
	Role.ADMIN_PH,
	Role.STAFF,
	Role.PRESIDENTE_CONSEJO,
	Role.CONSEJERO,
];
const OWN_CASES_ROLES: readonly string[] = [Role.RESIDENTE, Role.COPROPIETARIO];
const CREATE_ROLES: readonly string[] = [
	Role.ADMIN_PH,
	Role.RESIDENTE,
	Role.COPROPIETARIO,
];
const STATUS_CHANGE_ROLES: readonly string[] = [Role.ADMIN_PH, Role.STAFF];

export type PqrsReadScope = "all" | "own" | "none";

/**
 * [DECIDIDO-CEO 2026-12-10, revogavel] D-4: a resident or copropietario reads only the cases they radicated.
 * The rule is implemented here and in the HTTP layer: the list filters by requester_user_id (migration 0085 link).
 */
export function pqrsReadScope(roles: readonly string[]): PqrsReadScope {
	if (roles.some((r) => ALL_CASES_ROLES.includes(r))) return "all";
	if (roles.some((r) => OWN_CASES_ROLES.includes(r))) return "own";
	return "none";
}

/** Per-case read check. `requesterUserId` is the radicating user; null (no link) reads as "not theirs". */
export function canReadPqrs(
	roles: readonly string[],
	userId: string,
	requesterUserId: string | null,
): boolean {
	const scope = pqrsReadScope(roles);
	if (scope === "all") return true;
	if (scope === "own")
		return requesterUserId !== null && requesterUserId === userId;
	return false;
}

export function canCreatePqrs(roles: readonly string[]): boolean {
	return roles.some((r) => CREATE_ROLES.includes(r));
}

export function canChangePqrsStatus(roles: readonly string[]): boolean {
	return roles.some((r) => STATUS_CHANGE_ROLES.includes(r));
}

// ---------------------------------------------------------------------------------------------------------
// Final answers (RN-8, D-12, C-4).
// ---------------------------------------------------------------------------------------------------------

export type ResponseAuthor =
	| { kind: "human"; roles: readonly string[] }
	| { kind: "agent"; agentId: string };

/**
 * [DECIDIDO-CEO 2026-12-10, revogavel] D-12: the final answer to a petition is always written by a human
 * admin_ph. An agent may receive, classify and route, never answer. Approval records do not change this.
 */
export function canAuthorFinalResponse(author: ResponseAuthor): PolicyResult {
	if (author.kind === "agent") return { ok: false, code: "agent_author" };
	if (!author.roles.includes(Role.ADMIN_PH))
		return { ok: false, code: "forbidden_role" };
	return { ok: true };
}

// ---------------------------------------------------------------------------------------------------------
// Anonymous and identified requesters (spec section 5: requester_membership_id is PII; section 4 RN-5).
// ---------------------------------------------------------------------------------------------------------

export type RequesterMode = "identified" | "anonymous";

/** Only an identified case can be linked to a requester, so only it can be read by that requester. */
export function requiresRequesterLink(mode: RequesterMode): boolean {
	return mode === "identified";
}

/** Anonymous cases never send a confirmation to the requester: there is no one to address. */
export function canNotifyRequester(
	mode: RequesterMode,
	hasOperativeChannel: boolean,
): boolean {
	return mode === "identified" && hasOperativeChannel;
}

// ---------------------------------------------------------------------------------------------------------
// Event payloads (spec section 7, ADR-020). Minimal fields only: no subject, no contact data.
// ---------------------------------------------------------------------------------------------------------

export type PqrsCaseCreatedV1 = {
	pqrs_id: string;
	coproperty_id: string;
	radicado_number: number;
	type_code: string;
	routed_to: RoutedModule;
	occurred_at: string;
};

export type PqrsStatusChangedV1 = {
	pqrs_id: string;
	coproperty_id: string;
	from_status: string;
	to_status: string;
	actor: string;
};

export function pqrsCaseCreatedPayload(
	row: {
		id: string;
		coproperty_id: string;
		radicado_number: number;
		type_code: string;
		routed_to: RoutedModule;
	},
	occurredAt: Date,
): PqrsCaseCreatedV1 {
	return {
		pqrs_id: row.id,
		coproperty_id: row.coproperty_id,
		radicado_number: row.radicado_number,
		type_code: row.type_code,
		routed_to: row.routed_to,
		occurred_at: occurredAt.toISOString(),
	};
}

export function pqrsStatusChangedPayload(input: {
	pqrsId: string;
	copropertyId: string;
	fromStatus: string;
	toStatus: string;
	actorUserId: string;
}): PqrsStatusChangedV1 {
	return {
		pqrs_id: input.pqrsId,
		coproperty_id: input.copropertyId,
		from_status: input.fromStatus,
		to_status: input.toStatus,
		actor: input.actorUserId,
	};
}

// ---------------------------------------------------------------------------------------------------------
// Provisional response days and assignment, escalation rules (M5 persistence, migration 0085).
// ---------------------------------------------------------------------------------------------------------

/**
 * [RESOLVIDO-PROVISORIO, revisao juridica pendente] Default business days per type, copied from the "Plazo orientativo
 * default" column of docs/product/matriz-pqrs-tipos-plazos.md. Not validated by counsel (D-5, Q-1). Snapshotted on
 * each case at radicado time and never exposed by the API until the matriz is approved (C-2).
 */
export const PROVISIONAL_RESPONSE_DAYS_BY_TYPE: Readonly<Record<string, number>> = {
	"PQRS-PET": 15,
	"PQRS-QUE": 15,
	"PQRS-REC": 15,
	"PQRS-SUG": 30,
	"PQRS-DEN": 10,
	"PQRS-ACC": 5,
	"PQRS-PAG": 10,
	"PQRS-ASM": 20,
	"PQRS-DAT": 10,
};

export function provisionalResponseDays(typeCode: string): number {
	return PROVISIONAL_RESPONSE_DAYS_BY_TYPE[typeCode] ?? 15;
}

/** Modules a case can be escalated to. M5 is the case's own module and is not an escalation target. */
export const ESCALATION_TARGETS = ["M11", "M21", "M25", "M33"] as const;
export type EscalationTarget = (typeof ESCALATION_TARGETS)[number];

export function isEscalationTarget(value: unknown): value is EscalationTarget {
	return typeof value === "string" && (ESCALATION_TARGETS as readonly string[]).includes(value);
}

/** Assignment follows the status-change matrix: admin_ph and staff (section 3 of the spec). */
export function canAssignPqrs(roles: readonly string[]): boolean {
	return canChangePqrsStatus(roles);
}

export function canEscalatePqrs(roles: readonly string[]): boolean {
	return canChangePqrsStatus(roles);
}

export type PqrsCaseEscalatedV1 = {
	pqrs_id: string;
	coproperty_id: string;
	radicado_number: number;
	target_module: EscalationTarget;
	actor: string;
	occurred_at: string;
};

/** Minimal payload (spec section 7): no subject, no requester, no answer text. */
export function pqrsCaseEscalatedPayload(input: {
	pqrsId: string;
	copropertyId: string;
	radicadoNumber: number;
	targetModule: EscalationTarget;
	actorUserId: string;
	occurredAt: Date;
}): PqrsCaseEscalatedV1 {
	return {
		pqrs_id: input.pqrsId,
		coproperty_id: input.copropertyId,
		radicado_number: input.radicadoNumber,
		target_module: input.targetModule,
		actor: input.actorUserId,
		occurred_at: input.occurredAt.toISOString(),
	};
}
