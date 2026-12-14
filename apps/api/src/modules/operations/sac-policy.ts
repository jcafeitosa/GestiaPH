// M33 SAC multinivel rules as pure functions. No database and no clock: callers pass `now`, calendars and SLA policies.
// Source: docs/specs/modulos/M33-sac.md (RN-1 to RN-11, decisions D-1 to D-13).
//
// Decisions follow the spec recommendation and are marked [DECIDIDO-CEO 2026-12-10, revogavel].
// Legal questions are marked [RESOLVIDO-PROVISORIO, revisao juridica pendente].
// Jurisdiction data (SLA values, holidays, categories) enters as arguments, never as constants in this file (RN-6, RN-7).

import { hasAnyRole, Role } from "../../auth/roles.ts";

export const SAC_TIERS = ["L0", "L1", "L2"] as const;
export type SacTier = (typeof SAC_TIERS)[number];

/** P0 to P3 is the runbook scale (SAC-L0) and the COO SLA matrix (docs/ops/matriz-sla-canonica.md section 1). */
export const SAC_PRIORITIES = ["P0", "P1", "P2", "P3"] as const;
export type SacPriority = (typeof SAC_PRIORITIES)[number];

/**
 * Priority a ticket opens with. A requester cannot set priority, so the ticket takes the lowest one until an agent triages
 * it (the matrix gives L1/L2 P3 the L0 P3 targets). [SEM-FONTE: confirm the opening priority with COO/CPO.]
 */
export const SAC_OPENING_PRIORITY: SacPriority = "P3";

export function isSacPriority(value: unknown): value is SacPriority {
  return typeof value === "string" && (SAC_PRIORITIES as readonly string[]).includes(value);
}

/** Product vocabulary (spec section 5). The sac_ticket CHECK still accepts only open and escalated (see the report). */
export const SAC_STATUSES = [
  "nuevo",
  "en_proceso",
  "pendiente_cliente",
  "escalado",
  "resuelto",
  "cerrado",
] as const;
export type SacStatus = (typeof SAC_STATUSES)[number];

/** Roles that are not in `Role` yet (D-5): they need the memberships_roles_check migration before anyone holds them. */
export const SAC_ROLE = {
  HELPDESK_ADMIN: "helpdesk_admin",
  SAC_AGENT: "sac_agent",
} as const;

// [DECIDIDO-CEO 2026-12-10, revogavel] D-5: platform_support sits in the same queue as platform_operator (L0);
// helpdesk_admin runs L1; sac_agent runs L2 without category administration.
const TIER_VIEWERS: Readonly<Record<SacTier, readonly string[]>> = {
  // RN-1 / RN-2: the L0 queue is for the platform desk only. No customer-organisation role reaches it.
  L0: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
  L1: [Role.DIRECTOR, SAC_ROLE.HELPDESK_ADMIN],
  // L2 is the customer-organisation queue. staff and director keep the read the existing route grants (report).
  L2: [Role.ADMIN_PH, SAC_ROLE.SAC_AGENT, Role.STAFF, Role.DIRECTOR],
};

const TIER_ASSIGNERS: Readonly<Record<SacTier, readonly string[]>> = {
  L0: [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT],
  L1: [Role.DIRECTOR, SAC_ROLE.HELPDESK_ADMIN],
  L2: [Role.ADMIN_PH, SAC_ROLE.SAC_AGENT],
};

/** Roles that may open a ticket. Residente opens L2 tickets about its own unit (US-1). */
const OPENER_ROLES: readonly string[] = [Role.RESIDENTE, SAC_ROLE.SAC_AGENT, Role.ADMIN_PH];

/** Who may escalate out of a tier (RN-3, RN-5). L0 has nothing above it: engineering is outside this module. */
const ESCALATOR_ROLES: Partial<Record<SacTier, readonly string[]>> = {
  L2: [Role.ADMIN_PH, SAC_ROLE.SAC_AGENT],
  L1: [Role.DIRECTOR, SAC_ROLE.HELPDESK_ADMIN],
};

const NEXT_TIER: Partial<Record<SacTier, SacTier>> = { L2: "L1", L1: "L0" };

/** The tier one escalation step above `tier` (RN-3, RN-5), or null when there is none (L0). */
export function nextTierFor(tier: SacTier): SacTier | null {
  return NEXT_TIER[tier] ?? null;
}

/** Desk separation: platform staff work the L0 desk; a customer-organisation role never reaches L0. */
export function isPlatformDeskRole(roles: readonly string[]): boolean {
  return hasAnyRole(roles, [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT]);
}

export function canViewTier(roles: readonly string[], tier: SacTier): boolean {
  return hasAnyRole(roles, TIER_VIEWERS[tier]);
}

/**
 * Tiers a tenant route may serve. L0 is always excluded: it is the platform desk, reachable only through the audited
 * support session, so a tenant membership that happens to hold a platform role must not open it on a tenant route.
 */
export function tenantViewableTiers(roles: readonly string[]): SacTier[] {
  return SAC_TIERS.filter((tier) => tier !== "L0" && canViewTier(roles, tier));
}

export function canAssignInTier(roles: readonly string[], tier: SacTier): boolean {
  return hasAnyRole(roles, TIER_ASSIGNERS[tier]);
}

/** Tier a new ticket opens at for this actor, or null when the actor may not open tickets. */
export function openTierFor(roles: readonly string[]): SacTier | null {
  return hasAnyRole(roles, OPENER_ROLES) ? "L2" : null;
}

/** Priority (P0 to P3) is set by agents only. A requester cannot raise its own ticket. [SEM-FONTE: confirm with CPO]. */
export function canSetPriority(roles: readonly string[]): boolean {
  return SAC_TIERS.some((tier) => canAssignInTier(roles, tier));
}

// ---------------------------------------------------------------------------------------------------------------
// Ticket state machine. The transition set is an implementation choice: the spec lists the statuses, not the edges.
// [SEM-FONTE: confirm the edges with CPO before the status column is migrated.]

const SAC_TRANSITIONS: Readonly<Record<SacStatus, readonly SacStatus[]>> = {
  nuevo: ["en_proceso", "escalado"],
  en_proceso: ["pendiente_cliente", "escalado", "resuelto"],
  pendiente_cliente: ["en_proceso"],
  escalado: ["en_proceso"],
  resuelto: ["cerrado", "en_proceso"],
  cerrado: [],
};

/** Moves a requester may make: it answers a question, confirms the solution, or reopens it. */
const REQUESTER_MOVES: ReadonlySet<string> = new Set([
  "pendiente_cliente>en_proceso",
  "resuelto>cerrado",
  "resuelto>en_proceso",
]);

export type SacActor = "agent" | "requester";

export type Check<E extends string> = { ok: true } | { ok: false; code: E };

export type TransitionError = "invalid_transition" | "forbidden";

export function checkSacTransition(from: SacStatus, to: SacStatus, actor: SacActor): Check<TransitionError> {
  if (!SAC_TRANSITIONS[from].includes(to)) return { ok: false, code: "invalid_transition" };
  if (actor === "agent") return { ok: true };
  return REQUESTER_MOVES.has(`${from}>${to}`) ? { ok: true } : { ok: false, code: "forbidden" };
}

/**
 * Statuses an escalation may leave from. It is not a status edge: a ticket that is still worked (nuevo, en_proceso) or
 * already escalado (L1 escalates again to L0 without taking the ticket back) may go up; pendiente_cliente, resuelto and
 * cerrado may not. [SEM-FONTE: confirm with CPO.]
 */
const ESCALATABLE_FROM: ReadonlySet<SacStatus> = new Set<SacStatus>(["nuevo", "en_proceso", "escalado"]);

export function canEscalateFrom(status: SacStatus): boolean {
  return ESCALATABLE_FROM.has(status);
}

// ---------------------------------------------------------------------------------------------------------------
// Escalation between tiers (RN-3, RN-4, RN-5). The ticket keeps its id and history; only the tier moves.

export type SacCategory = { id: string; tier: SacTier; escalableToL0: boolean };

export type EscalationError =
  | "invalid_path"
  | "forbidden"
  | "category_required"
  | "category_wrong_tier"
  | "category_not_escalable";

export type EscalationInput = {
  fromTier: SacTier;
  toTier: SacTier;
  roles: readonly string[];
  category: SacCategory | null;
};

/**
 * RN-3: L2 to L1 needs a category of the L2 catalogue. RN-5: L1 to L0 needs a category flagged escalable to L0.
 * Escalation moves one tier at a time, so L2 to L0 is an invalid path.
 */
export function checkEscalation(input: EscalationInput): Check<EscalationError> {
  if (NEXT_TIER[input.fromTier] !== input.toTier) return { ok: false, code: "invalid_path" };
  const escalators = ESCALATOR_ROLES[input.fromTier] ?? [];
  if (!hasAnyRole(input.roles, escalators)) return { ok: false, code: "forbidden" };
  if (input.category === null) return { ok: false, code: "category_required" };
  if (input.category.tier !== input.fromTier) return { ok: false, code: "category_wrong_tier" };
  if (input.toTier === "L0" && !input.category.escalableToL0) return { ok: false, code: "category_not_escalable" };
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------------------------
// SLA by tier and priority (RN-6, RN-7). Policies and calendars are data, injected by the caller.

const MINUTE_MS = 60_000;
/** Scan bound for business-time arithmetic: one year of minutes. A calendar with no working time fails here, not in a loop. */
const MAX_SCAN_MINUTES = 366 * 24 * 60;

/**
 * Working time in local time, no DST (Colombia has none; the offset is data). `workdayStartMinute` and
 * `workdayEndMinute` are minutes after local midnight. `holidays` are local dates as YYYY-MM-DD.
 */
export type BusinessCalendar = {
  utcOffsetMinutes: number;
  /** 0 = Sunday ... 6 = Saturday, local. */
  workingWeekdays: readonly number[];
  workdayStartMinute: number;
  workdayEndMinute: number;
  holidays: ReadonlySet<string>;
};

export type SlaPolicy = {
  tier: SacTier;
  priority: SacPriority;
  countryCode: string;
  /** null is the default for the country; a scope id overrides it for one coproperty or management company (D-9). */
  scopeId: string | null;
  firstResponseMinutes: number;
  /** null: no numeric resolution target (L0 P0 is fixed in the postmortem, matrix section 2). */
  resolutionMinutes: number | null;
  /** null means elapsed time. The caller picks it per policy; a missing calendar must not default to elapsed silently. */
  calendar: BusinessCalendar | null;
};

export type SlaSelector = { tier: SacTier; priority: SacPriority; countryCode: string; scopeId: string };

/** D-9 [DECIDIDO-CEO 2026-12-10, revogavel]: a coproperty calendar wins; the management company calendar is the default. */
export function resolveCalendar(
  copropertyCalendar: BusinessCalendar | null,
  managementCompanyCalendar: BusinessCalendar | null,
): BusinessCalendar | null {
  return copropertyCalendar ?? managementCompanyCalendar;
}

/** RN-6 / D-4 [DECIDIDO-CEO 2026-12-10, revogavel]: a scope override beats the country default. Null when none matches. */
export function resolveSlaPolicy(policies: readonly SlaPolicy[], selector: SlaSelector): SlaPolicy | null {
  const matches = policies.filter(
    (p) =>
      p.tier === selector.tier &&
      p.priority === selector.priority &&
      p.countryCode === selector.countryCode &&
      (p.scopeId === null || p.scopeId === selector.scopeId),
  );
  return matches.find((p) => p.scopeId === selector.scopeId) ?? matches.find((p) => p.scopeId === null) ?? null;
}

/** True when the local time of `instant` is inside a working window of the calendar. */
export function isBusinessMinute(instant: Date, calendar: BusinessCalendar): boolean {
  const local = new Date(instant.getTime() + calendar.utcOffsetMinutes * MINUTE_MS);
  if (!calendar.workingWeekdays.includes(local.getUTCDay())) return false;
  if (calendar.holidays.has(local.toISOString().slice(0, 10))) return false;
  const minuteOfDay = local.getUTCHours() * 60 + local.getUTCMinutes();
  return minuteOfDay >= calendar.workdayStartMinute && minuteOfDay < calendar.workdayEndMinute;
}

/** Adds `minutes` of working time to `start`, skipping nights, weekends and holidays of the calendar (RN-7). */
export function addBusinessMinutes(start: Date, minutes: number, calendar: BusinessCalendar): Date {
  if (!Number.isInteger(minutes) || minutes < 0) throw new RangeError("minutes must be a non-negative integer");
  let cursor = start.getTime();
  let remaining = minutes;
  for (let scanned = 0; remaining > 0; scanned++) {
    if (scanned >= MAX_SCAN_MINUTES) throw new Error("business calendar has no working time within the scan bound");
    if (isBusinessMinute(new Date(cursor), calendar)) remaining -= 1;
    cursor += MINUTE_MS;
  }
  return new Date(cursor);
}

export function computeSlaDeadlines(
  openedAt: Date,
  policy: Pick<SlaPolicy, "firstResponseMinutes" | "resolutionMinutes" | "calendar">,
): { firstResponseDueAt: Date; resolutionDueAt: Date | null } {
  const due = (minutes: number): Date =>
    policy.calendar
      ? addBusinessMinutes(openedAt, minutes, policy.calendar)
      : new Date(openedAt.getTime() + minutes * MINUTE_MS);
  return {
    firstResponseDueAt: due(policy.firstResponseMinutes),
    resolutionDueAt: policy.resolutionMinutes === null ? null : due(policy.resolutionMinutes),
  };
}

/** Both deadlines for a ticket opened at `openedAt`, or NULLs when no policy matches (no target is guessed). */
export function deadlinesForTicket(
  policies: readonly SlaPolicy[],
  selector: SlaSelector,
  openedAt: Date,
): { firstResponseDueAt: Date | null; resolutionDueAt: Date | null } {
  const policy = resolveSlaPolicy(policies, selector);
  if (policy === null) return { firstResponseDueAt: null, resolutionDueAt: null };
  return computeSlaDeadlines(openedAt, policy);
}

/** A milestone is breached when it was completed (or is still open) after its due instant. */
export function isSlaBreached(dueAt: Date, now: Date, completedAt: Date | null): boolean {
  return (completedAt ?? now).getTime() > dueAt.getTime();
}

// ---------------------------------------------------------------------------------------------------------------
// CSAT (RN-11): one answer per ticket, only once the ticket is closed.
// [RESOLVIDO-PROVISORIO, revisao juridica pendente] D-12: public display of the CSAT needs a Legal opinion. This check
// covers only the submission; nothing here renders the answer publicly.

export type CsatError = "not_closed" | "already_answered" | "invalid_score";

export function checkCsat(status: SacStatus, alreadyAnswered: boolean, score: unknown): Check<CsatError> {
  if (status !== "cerrado") return { ok: false, code: "not_closed" };
  if (alreadyAnswered) return { ok: false, code: "already_answered" };
  if (typeof score !== "number" || !Number.isInteger(score) || score < 1 || score > 5) {
    return { ok: false, code: "invalid_score" };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------------------------
// PII masking on the L0 desk (RN-2, runbook PII L0: phone and e-mail masked, document partial).
// [SEM-FONTE: number of visible characters is a CSO choice; the runbook only says partial. Confirm with CSO.]

const MASK = "*";

function maskAllButLast(value: string, visible: number): string {
  const chars = [...value];
  if (chars.length <= visible) return MASK.repeat(chars.length);
  return MASK.repeat(chars.length - visible) + chars.slice(-visible).join("");
}

export function maskPhone(value: string): string {
  return maskAllButLast(value.replace(/\s+/g, ""), 2);
}

export function maskDocument(value: string): string {
  return maskAllButLast(value.trim(), 4);
}

export function maskEmail(value: string): string {
  const at = value.lastIndexOf("@");
  if (at <= 0) return MASK.repeat(value.length);
  const local = value.slice(0, at);
  const domain = value.slice(at);
  return `${local.charAt(0)}${MASK.repeat(Math.max(local.length - 1, 1))}${domain}`;
}
