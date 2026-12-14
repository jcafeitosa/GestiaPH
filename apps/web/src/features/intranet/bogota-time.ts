// The intranet forms' datetime-local values are wall time in the copropiedad (America/Bogota, fixed UTC-05:00,
// no DST), not in the admin's browser zone: an admin outside Bogota must create the event at the hour residents
// will see. Returns epoch ms, NaN if the value is not a real wall time.
const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/**
 * Validates the components before mounting the instant: Date.parse silently normalizes impossible wall times
 * (2027-02-31 rolls into March, 24:00 rolls into the next day), so a nonexistent day of month, an out-of-range
 * month/hour/minute/second is rejected here instead.
 */
export function bogotaLocalToMs(value: string): number {
  const match = LOCAL_DATETIME.exec(value);
  if (!match) return NaN;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) return NaN;
  if (day < 1 || day > daysInMonth(year, month)) return NaN;
  // setUTCFullYear (not Date.UTC) so years below 100 are not remapped into the 1900s.
  const wallAsUtc = new Date(0);
  wallAsUtc.setUTCFullYear(year, month - 1, day);
  wallAsUtc.setUTCHours(hour, minute, second, 0);
  // Bogota wall time as if UTC, plus the fixed 5h offset back to the real UTC instant.
  return wallAsUtc.getTime() + 5 * 3600_000;
}
