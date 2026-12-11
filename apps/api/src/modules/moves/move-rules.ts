// M18 Mudanzas (PR 1, move core): pure rules. No I/O, no database, no clock except the `now` argument.
// Spec docs/specs/modulos/M18-mudanzas-censos.md §4-§7. Legal effect is out of scope: no fine, sanction or
// paz y salvo check lives here (G-LEGAL-OPS, D-7, D-9).
// No legal constant is defined in code (C-3): quota, lead time and blackout come from move_policy, and NULL means off.
// [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] Ley 1581 de 2012 (plates are personal data) and Ley 675 de 2001
// (no fines without acta): the rules here only restrict and record; they never sanction.
import { createHash, createHmac, randomBytes } from "node:crypto";
import { Role, type RoleId } from "../../auth/roles.ts";

export const MOVE_DIRECTIONS = ["in", "out"] as const;
export type MoveDirection = (typeof MOVE_DIRECTIONS)[number];

export const MOVE_STATUSES = [
  "requested",
  "approved",
  "rejected",
  "scheduled",
  "in_progress",
  "completed",
  "cancelled",
] as const;
export type MoveStatus = (typeof MOVE_STATUSES)[number];

/** Statuses that hold a slot of the daily quota. Rejected and cancelled requests release it. */
export const MOVE_QUOTA_STATUSES: readonly MoveStatus[] = ["requested", "approved", "scheduled", "in_progress", "completed"];

// Roles (spec M18 §3). Residente and copropietario request for their own unit; admin decides and writes the policy.
export const MOVE_REQUEST_ROLES: readonly RoleId[] = [Role.COPROPIETARIO, Role.RESIDENTE];
export const MOVE_READ_ROLES: readonly RoleId[] = [Role.ADMIN_PH, Role.COPROPIETARIO, Role.RESIDENTE];
export const MOVE_DECIDE_ROLES: readonly RoleId[] = [Role.ADMIN_PH];
export const MOVE_POLICY_READ_ROLES: readonly RoleId[] = [
  Role.ADMIN_PH,
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.SECRETARIO_CONSEJO,
  Role.TESORERO_CONSEJO,
];
export const MOVE_POLICY_WRITE_ROLES: readonly RoleId[] = [Role.ADMIN_PH];

export const MAX_COMPANY_NAME_LENGTH = 120;
export const MAX_CLIENT_EVENT_ID_LENGTH = 100;
export const MAX_DECISION_REASON_LENGTH = 500;
export const MAX_BLACKOUT_DATES = 366;
export const MAX_LEAD_TIME_DAYS = 365;
export const MAX_MOVES_PER_DAY = 1000;
/** Minimum length of the plate HMAC key. Shorter keys are refused by the handler (503). */
export const MIN_PLATE_KEY_LENGTH = 32;

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
// America/Bogota is UTC-5 all year (no DST since 1993). Spec §8 and A-10 fix the zone for CO.
const BOGOTA_SHIFT_MS = 5 * HOUR_MS;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };
export type MoveDecision = { ok: true } | { ok: false; error: string };

// ---- State machine (spec M18 §4, product flow). Terminal: rejected, completed, cancelled. ----

const MOVE_TRANSITIONS: Record<MoveStatus, readonly MoveStatus[]> = {
  requested: ["approved", "rejected", "cancelled"],
  approved: ["scheduled", "cancelled"],
  scheduled: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  rejected: [],
  completed: [],
  cancelled: [],
};

/** Pure guard for every move status change. The store locks the row FOR UPDATE before asking. */
export function canTransitionMove(from: MoveStatus, to: MoveStatus): boolean {
  return MOVE_TRANSITIONS[from].includes(to);
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

// ---- Calendar in America/Bogota (fixed UTC-5) ----

/** Local calendar day (YYYY-MM-DD) of an instant in America/Bogota. */
export function bogotaDay(instant: Date): string {
  return new Date(instant.getTime() - BOGOTA_SHIFT_MS).toISOString().slice(0, 10);
}

/** [start, end) instants of one local day in America/Bogota. */
export function bogotaDayBounds(day: string): { start: Date; end: Date } {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, date) + BOGOTA_SHIFT_MS);
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

/** Minutes after 00:00 in America/Bogota, 0..1439. */
export function bogotaMinuteOfDay(instant: Date): number {
  const local = new Date(instant.getTime() - BOGOTA_SHIFT_MS);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

function isRealDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [year = 0, month = 0, date = 0] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(year, month - 1, date));
  return probe.toISOString().slice(0, 10) === value;
}

// ---- Decision on a requested window (quota, lead time, blackout, allowed hours) ----

/** The policy as the decision needs it. Mirrors move_policy; NULL and empty mean the rule is off. */
export type MoveRules = {
  maxMovesPerDay: number | null;
  allowedStartMinute: number | null;
  allowedEndMinute: number | null;
  blackoutDates: readonly string[];
  leadTimeDays: number | null;
};

export type MoveWindow = { windowStart: Date; windowEnd: Date };

/**
 * Decides whether a requested window can be created. Order: past window, lead time (RN-3), blackout (RN-2),
 * allowed hours, then daily quota (RN-1). `activeOnDay` counts quota-holding requests in the same local day.
 * Pure: the store passes the count it read under the policy lock.
 */
export function decideMoveWindow(input: {
  rules: MoveRules;
  window: MoveWindow;
  now: Date;
  activeOnDay: number;
}): MoveDecision {
  const { rules, window, now, activeOnDay } = input;
  const start = window.windowStart;
  const end = window.windowEnd;
  if (start.getTime() <= now.getTime()) return { ok: false, error: "window_in_past" };

  if (rules.leadTimeDays !== null && start.getTime() < now.getTime() + rules.leadTimeDays * DAY_MS) {
    return { ok: false, error: "lead_time" };
  }

  if (rules.blackoutDates.includes(bogotaDay(start))) return { ok: false, error: "blackout_date" };

  if (rules.allowedStartMinute !== null && rules.allowedEndMinute !== null) {
    const from = bogotaMinuteOfDay(start);
    const until = bogotaMinuteOfDay(end);
    if (from < rules.allowedStartMinute || until > rules.allowedEndMinute) {
      return { ok: false, error: "outside_allowed_hours" };
    }
  }

  if (rules.maxMovesPerDay !== null && activeOnDay >= rules.maxMovesPerDay) {
    return { ok: false, error: "quota_exceeded" };
  }
  return { ok: true };
}

// ---- Request input (POST /v1/move-requests) ----

export type MoveRequestInput = {
  unitId: string;
  direction: MoveDirection;
  windowStart: Date;
  windowEnd: Date;
  companyName: string;
  /** Normalized plate (upper case, no spaces or hyphens), or null. Hashed by the store; never persisted in clear. */
  plate: string | null;
  clientEventId: string;
};

/** Validates the body of POST /v1/move-requests. Returns a normalized value or a stable error code. */
export function validateMoveRequestInput(body: unknown): ValidationResult<MoveRequestInput> {
  if (typeof body !== "object" || body === null) return { ok: false, error: "invalid_body" };
  const raw = body as Record<string, unknown>;

  if (!isUuid(raw.unitId)) return { ok: false, error: "invalid_unit_id" };
  const direction = raw.direction;
  if (typeof direction !== "string" || !(MOVE_DIRECTIONS as readonly string[]).includes(direction)) {
    return { ok: false, error: "invalid_direction" };
  }

  const windowStart = parseInstant(raw.windowStart);
  const windowEnd = parseInstant(raw.windowEnd);
  if (!windowStart || !windowEnd) return { ok: false, error: "invalid_window" };
  if (windowEnd.getTime() <= windowStart.getTime()) return { ok: false, error: "invalid_window" };
  // The quota and blackout are per local day, so one window must stay within one day in America/Bogota.
  if (bogotaDay(windowStart) !== bogotaDay(windowEnd)) return { ok: false, error: "window_crosses_day" };

  const companyName = typeof raw.companyName === "string" ? raw.companyName.trim() : "";
  if (companyName.length === 0 || companyName.length > MAX_COMPANY_NAME_LENGTH) {
    return { ok: false, error: "invalid_company" };
  }

  let plate: string | null = null;
  if (raw.vehiclePlate !== undefined && raw.vehiclePlate !== null && raw.vehiclePlate !== "") {
    if (typeof raw.vehiclePlate !== "string") return { ok: false, error: "invalid_plate" };
    plate = normalizePlate(raw.vehiclePlate);
    if (plate === null) return { ok: false, error: "invalid_plate" };
  }

  const clientEventId = typeof raw.clientEventId === "string" ? raw.clientEventId.trim() : "";
  if (clientEventId.length === 0 || clientEventId.length > MAX_CLIENT_EVENT_ID_LENGTH) {
    return { ok: false, error: "invalid_client_event_id" };
  }

  return {
    ok: true,
    value: { unitId: raw.unitId, direction: direction as MoveDirection, windowStart, windowEnd, companyName, plate, clientEventId },
  };
}

/** Whether a membership role plus the caller's context role allows a request for that unit (same rule as M17 votes). */
export function unitRequestable(membershipRole: string, roles: readonly RoleId[]): boolean {
  if (membershipRole === Role.COPROPIETARIO) return roles.includes(Role.COPROPIETARIO);
  if (membershipRole === Role.RESIDENTE) return roles.includes(Role.RESIDENTE);
  return false;
}

/** Upper case, spaces and hyphens removed, 5 to 8 letters or digits. Returns null when the shape is wrong. */
export function normalizePlate(raw: string): string | null {
  const plate = raw.toUpperCase().replace(/[\s-]/g, "");
  return /^[A-Z0-9]{5,8}$/.test(plate) ? plate : null;
}

/** HMAC-SHA256 of the normalized plate, keyed by a server secret. Equal plates match; the clear plate is not kept. */
export function hashPlate(plate: string, key: string): string {
  return createHmac("sha256", key).update(plate).digest("hex");
}

/** Gate QR token: 256 random bits. Only its SHA-256 is stored; the clear token is returned once, at approval. */
export function newGateToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashGateToken(token) };
}

export function hashGateToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function validateDecisionReason(body: unknown): ValidationResult<string> {
  if (typeof body !== "object" || body === null) return { ok: false, error: "invalid_body" };
  const reason = typeof (body as Record<string, unknown>).reason === "string" ? ((body as Record<string, unknown>).reason as string).trim() : "";
  if (reason.length === 0 || reason.length > MAX_DECISION_REASON_LENGTH) return { ok: false, error: "reason_required" };
  return { ok: true, value: reason };
}

// ---- Policy input (PUT /v1/move-policy). Full replacement: missing fields mean NULL or empty. ----

export type MovePolicyInput = {
  maxMovesPerDay: number | null;
  allowedStartMinute: number | null;
  allowedEndMinute: number | null;
  blackoutDates: string[];
  leadTimeDays: number | null;
};

export function validateMovePolicyInput(body: unknown): ValidationResult<MovePolicyInput> {
  if (typeof body !== "object" || body === null) return { ok: false, error: "invalid_body" };
  const raw = body as Record<string, unknown>;

  const maxMoves = nullableInteger(raw.maxMovesPerDay, 1, MAX_MOVES_PER_DAY);
  if (!maxMoves.ok) return { ok: false, error: "invalid_max_moves_per_day" };

  const leadTime = nullableInteger(raw.leadTimeDays, 0, MAX_LEAD_TIME_DAYS);
  if (!leadTime.ok) return { ok: false, error: "invalid_lead_time_days" };

  const hours = parseHours(raw.allowedStart, raw.allowedEnd);
  if (!hours.ok) return { ok: false, error: "invalid_hours" };

  const blackout = parseBlackoutDates(raw.blackoutDates);
  if (!blackout.ok) return { ok: false, error: "invalid_blackout_dates" };

  return {
    ok: true,
    value: {
      maxMovesPerDay: maxMoves.value,
      allowedStartMinute: hours.start,
      allowedEndMinute: hours.end,
      blackoutDates: blackout.value,
      leadTimeDays: leadTime.value,
    },
  };
}

/** "HH:MM" to minutes after midnight, or null when the clock text is absent. */
export function minuteToClock(minute: number | null): string | null {
  if (minute === null) return null;
  const hh = String(Math.floor(minute / 60)).padStart(2, "0");
  const mm = String(minute % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function nullableInteger(value: unknown, min: number, max: number): { ok: true; value: number | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) return { ok: false };
  return { ok: true, value };
}

function parseHours(
  startRaw: unknown,
  endRaw: unknown,
): { ok: true; start: number | null; end: number | null } | { ok: false } {
  const bothAbsent = (startRaw === undefined || startRaw === null) && (endRaw === undefined || endRaw === null);
  if (bothAbsent) return { ok: true, start: null, end: null };
  if (typeof startRaw !== "string" || typeof endRaw !== "string") return { ok: false };
  const start = CLOCK_RE.exec(startRaw);
  const end = CLOCK_RE.exec(endRaw);
  if (!start || !end) return { ok: false };
  const startMinute = Number(start[1]) * 60 + Number(start[2]);
  const endMinute = Number(end[1]) * 60 + Number(end[2]);
  if (startMinute >= endMinute) return { ok: false };
  return { ok: true, start: startMinute, end: endMinute };
}

function parseBlackoutDates(value: unknown): { ok: true; value: string[] } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: [] };
  if (!Array.isArray(value) || value.length > MAX_BLACKOUT_DATES) return { ok: false };
  const dates: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !isRealDate(item)) return { ok: false };
    dates.push(item);
  }
  if (new Set(dates).size !== dates.length) return { ok: false };
  return { ok: true, value: dates.sort() };
}

/** Only ISO-8601 with an explicit offset or Z. Local times are ambiguous and refused (same rule as M17). */
function parseInstant(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
