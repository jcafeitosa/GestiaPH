/**
 * Outbound contact window for non-emergency messages (G-LEGAL-COMMS-HORARIO).
 *
 * Rule set decided by the CEO coordinator on 2026-12-10, provisionally resolved:
 * - Mon–Fri 07:00–19:00 and Sat 08:00–15:00, America/Bogota. No Sundays, no Colombian public holidays.
 * - Collection (cobranza) contacts: at most one per local calendar day (Ley 2300 art. 3).
 * - Crisis bypass (PA-75, provisional): only `physical_safety` emergencies skip the window and the cap.
 *   The on-duty admin approves automatically, the contact is logged, and opt-out does not block it.
 *   Any other `emergency` gets no bypass.
 *
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] Applicability to PH and the exact
 * emergency definition still need legal review before go-live.
 */

/** Colombia has no DST; Bogota is UTC-5 all year. */
const BOGOTA_OFFSET_MS = -5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ContactPurpose = "collection" | "operational" | "emergency";

/**
 * Crisis exception (PA-75, provisional, PR #97): only physical-safety emergencies bypass the window.
 * The on-duty admin auto-approves, the contact is logged, and opt-out does not block it.
 */
export type CrisisException = {
  category: "physical_safety";
  onDutyAdminId: string;
  reason: string;
};

export type CrisisAuditRecord = {
  category: "physical_safety";
  onDutyAdminId: string;
  reason: string;
  approvedAt: Date;
};

export type ContactDecision =
  | { allowed: true; reason: "in_window" | "crisis_bypass"; audit?: CrisisAuditRecord }
  | { allowed: false; reason: "outside_window" | "daily_collection_limit"; nextAllowedAt: Date };

type OpenHours = { startHour: number; endHour: number };

/** Opening hours by ISO weekday (1 = Monday … 6 = Saturday). Sunday (0) is never open. */
const OPEN_HOURS: Record<number, OpenHours> = {
  1: { startHour: 7, endHour: 19 },
  2: { startHour: 7, endHour: 19 },
  3: { startHour: 7, endHour: 19 },
  4: { startHour: 7, endHour: 19 },
  5: { startHour: 7, endHour: 19 },
  6: { startHour: 8, endHour: 15 },
};

/** Calendar date in Bogota as UTC-based parts (wall clock encoded in a UTC Date). */
function bogotaWallClock(at: Date): Date {
  return new Date(at.getTime() + BOGOTA_OFFSET_MS);
}

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function utcDateKey(d: Date): string {
  return dateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Anonymous Gregorian algorithm (Meeus/Jones/Butcher). Returns a UTC date at midnight. */
export function easterSunday(year: number): Date {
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
  return new Date(Date.UTC(year, month - 1, day));
}

/** Ley Emiliani (Ley 51 de 1983): move a date to the next Monday, unless it already is one. */
function moveToMonday(d: Date): Date {
  const weekday = d.getUTCDay();
  return new Date(d.getTime() + ((8 - weekday) % 7) * DAY_MS);
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}

/** Colombian public holidays (Ley 51 de 1983 and Decreto 1373 de 2016) for one year, as "YYYY-MM-DD". */
export function colombianHolidays(year: number): Set<string> {
  const easter = easterSunday(year);
  const holidays = new Set<string>();
  const fixed: [number, number][] = [
    [1, 1],
    [5, 1],
    [7, 20],
    [8, 7],
    [12, 8],
    [12, 25],
  ];
  for (const [month, day] of fixed) holidays.add(dateKey(year, month, day));

  // Moved to the next Monday.
  const emiliani: [number, number][] = [
    [1, 6],
    [3, 19],
    [6, 29],
    [8, 15],
    [10, 12],
    [11, 1],
    [11, 11],
  ];
  for (const [month, day] of emiliani) {
    holidays.add(utcDateKey(moveToMonday(new Date(Date.UTC(year, month - 1, day)))));
  }

  // Holy Thursday and Good Friday are not moved.
  holidays.add(utcDateKey(addDays(easter, -3)));
  holidays.add(utcDateKey(addDays(easter, -2)));
  // Ascension (+39), Corpus Christi (+60) and Sacred Heart (+68) are moved to Monday.
  for (const offset of [39, 60, 68]) {
    holidays.add(utcDateKey(moveToMonday(addDays(easter, offset))));
  }
  return holidays;
}

const holidayCache = new Map<number, Set<string>>();
function holidaysFor(year: number): Set<string> {
  let set = holidayCache.get(year);
  if (!set) {
    set = colombianHolidays(year);
    holidayCache.set(year, set);
  }
  return set;
}

/** Opening hours for the Bogota calendar day that contains `wallDay`, or null when closed. */
function hoursForWallDay(wallDay: Date): OpenHours | null {
  const weekday = wallDay.getUTCDay();
  const hours = OPEN_HOURS[weekday];
  if (!hours) return null; // Sunday
  if (holidaysFor(wallDay.getUTCFullYear()).has(utcDateKey(wallDay))) return null;
  return hours;
}

/** True when a non-emergency contact is allowed at `at` by the time window alone. */
export function isInContactWindow(at: Date): boolean {
  const wall = bogotaWallClock(at);
  const hours = hoursForWallDay(wall);
  if (!hours) return false;
  const minutes = wall.getUTCHours() * 60 + wall.getUTCMinutes();
  return minutes >= hours.startHour * 60 && minutes < hours.endHour * 60;
}

/** First instant strictly after `at` when the window opens. Searches up to 366 days ahead. */
export function nextContactWindowOpen(at: Date): Date {
  const wall = bogotaWallClock(at);
  const startOfWallDay = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate());
  for (let offset = 0; offset <= 366; offset++) {
    const day = new Date(startOfWallDay + offset * DAY_MS);
    const hours = hoursForWallDay(day);
    if (!hours) continue;
    // Opening instant in UTC: wall clock hour minus the Bogota offset.
    const opensAt = new Date(day.getTime() + hours.startHour * 60 * 60 * 1000 - BOGOTA_OFFSET_MS);
    if (opensAt.getTime() > at.getTime()) return opensAt;
  }
  throw new Error("no contact window found within 366 days");
}

export type EvaluateContactInput = {
  at: Date;
  purpose: ContactPurpose;
  /** Collection contacts already sent to this recipient on the same Bogota calendar day. */
  collectionContactsToday?: number;
  /** Required for the crisis bypass. Other emergencies get no bypass. */
  crisis?: CrisisException;
};

/** Decides whether one outbound contact may be sent now. Pure: the caller supplies the daily count. */
export function evaluateOutboundContact(input: EvaluateContactInput): ContactDecision {
  if (input.purpose === "emergency" && input.crisis?.category === "physical_safety") {
    const reason = input.crisis.reason.trim();
    if (!input.crisis.onDutyAdminId || reason.length === 0) {
      throw new Error("crisis bypass needs an on-duty admin id and a reason");
    }
    return {
      allowed: true,
      reason: "crisis_bypass",
      audit: {
        category: "physical_safety",
        onDutyAdminId: input.crisis.onDutyAdminId,
        reason,
        approvedAt: input.at,
      },
    };
  }

  if (!isInContactWindow(input.at)) {
    return { allowed: false, reason: "outside_window", nextAllowedAt: nextContactWindowOpen(input.at) };
  }

  if (input.purpose === "collection" && (input.collectionContactsToday ?? 0) >= 1) {
    return {
      allowed: false,
      reason: "daily_collection_limit",
      nextAllowedAt: nextContactWindowOpen(endOfWallDay(input.at)),
    };
  }

  return { allowed: true, reason: "in_window" };
}

/** Instant at the start of the next Bogota calendar day after `at`. */
function endOfWallDay(at: Date): Date {
  const wall = bogotaWallClock(at);
  const nextDay = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + 1);
  return new Date(nextDay - BOGOTA_OFFSET_MS);
}
