/**
 * Centralized date and timezone utilities.
 *
 * Explicitly separates:
 * 1. Absolute instants (epoch milliseconds / Firestore Timestamps)
 * 2. Local financial calendar dates ("YYYY-MM-DD") in the user's timezone
 *
 * Avoids using `toISOString().slice(0, 10)` for local financial days, which
 * shifts early-morning IST (Asia/Kolkata, UTC+05:30) entries to the prior day.
 */

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
export const MIN_YEAR = 2000;
export const MAX_YEAR = 2100;

export interface CalendarDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(month: number, year: number): number {
  if (!Number.isInteger(month) || month < 1 || month > 12) return 30;
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function getSystemTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/**
 * Convert an absolute instant (Date or epoch ms) into calendar date parts
 * in the specified IANA timezone (defaults to runtime local timezone).
 */
export function getCalendarDateParts(
  input: Date | number = new Date(),
  timeZone?: string
): CalendarDateParts {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return getCalendarDateParts(new Date(), timeZone);
  }

  if (!timeZone) {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
    };
  }

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? date.getFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? date.getMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? date.getDate());
  return { year, month, day };
}

/**
 * Format an instant as a timezone-aware calendar date string ("YYYY-MM-DD").
 */
export function formatCalendarDate(
  input: Date | number = new Date(),
  timeZone?: string
): string {
  const { year, month, day } = getCalendarDateParts(input, timeZone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Format calendar date parts as "YYYY-MM-DD".
 */
export function partsToCalendarDate(parts: CalendarDateParts): string {
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

/**
 * Strictly parse a "YYYY-MM-DD" string into calendar parts, rejecting
 * impossible dates (e.g. 2026-02-29, 2026-04-31) and out-of-range years.
 */
export function parseCalendarDateParts(value: string): CalendarDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) return null;
  if (day < 1 || day > getDaysInMonth(month, year)) return null;
  return { year, month, day };
}

/**
 * Convert a "YYYY-MM-DD" calendar string into a local-time epoch ms timestamp.
 */
export function parseCalendarDateToLocalMs(
  value: string,
  hours = 12,
  minutes = 0,
  seconds = 0
): number | null {
  const parts = parseCalendarDateParts(value);
  if (!parts) return null;
  const dt = new Date(parts.year, parts.month - 1, parts.day, hours, minutes, seconds);
  if (
    dt.getFullYear() !== parts.year ||
    dt.getMonth() !== parts.month - 1 ||
    dt.getDate() !== parts.day
  ) {
    return null;
  }
  return dt.getTime();
}

/**
 * Day difference between two calendar dates: (target - base) in whole calendar days.
 * Uses UTC midnight of pure calendar components so DST transitions never cause
 * off-by-one 23h/25h errors.
 */
export function diffCalendarDays(target: CalendarDateParts, base: CalendarDateParts): number {
  const targetUtc = Date.UTC(target.year, target.month - 1, target.day);
  const baseUtc = Date.UTC(base.year, base.month - 1, base.day);
  return Math.round((targetUtc - baseUtc) / 86_400_000);
}

/**
 * Add (or subtract) whole calendar days safely across month/year/leap boundaries.
 */
export function addCalendarDays(
  parts: CalendarDateParts,
  deltaDays: number
): CalendarDateParts {
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

/**
 * Return ISO weekday: 1 = Monday ... 7 = Sunday (DST-safe).
 */
export function getIsoWeekday(parts: CalendarDateParts): number {
  const day = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  return day === 0 ? 7 : day;
}

/**
 * Return the Monday of the ISO week containing `parts`.
 */
export function getIsoWeekStart(parts: CalendarDateParts): CalendarDateParts {
  const isoDay = getIsoWeekday(parts);
  return addCalendarDays(parts, -(isoDay - 1));
}

export function getMonthKey(parts: CalendarDateParts): string {
  return `${parts.month}-${parts.year}`;
}

export function isSameMonth(
  month: number,
  year: number,
  now: Date | number = new Date(),
  timeZone?: string
): boolean {
  const parts = getCalendarDateParts(now, timeZone);
  return month === parts.month && year === parts.year;
}
