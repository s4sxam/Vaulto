/**
 * Centralized recurring reminder engine.
 *
 * Fixes the legacy bug where WEEKLY and ONCE reminders shared month-based
 * `M-YYYY` paid tracking with MONTHLY reminders.
 *
 * Occurrence identity scheme:
 * - MONTHLY: `M-YYYY` (e.g. "4-2026") — 100% compatible with legacy `lastPaidMonth`
 * - WEEKLY:  `W-YYYY-MM-DD` (Monday of the ISO week containing the due date)
 * - ONCE:    `once` (never regenerates once completed)
 */

import { Reminder } from '../types/models';
import {
  addCalendarDays,
  CalendarDateParts,
  diffCalendarDays,
  getCalendarDateParts,
  getDaysInMonth,
  getIsoWeekStart,
  getMonthKey,
  partsToCalendarDate,
} from './dates';

export type ReminderState = 'paid' | 'skipped' | 'overdue' | 'today' | 'soon' | 'upcoming';

export interface ReminderComputedStatus {
  state: ReminderState;
  label: string;
  isPaid: boolean;
  isSkipped: boolean;
  occurrenceKey: string;
  dueDate: CalendarDateParts;
  dueDateKey: string; // "YYYY-MM-DD"
  daysDiff: number; // positive = days left, 0 = today, negative = days overdue
}

const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function getWeeklyWeekday(dueDay: number): number {
  const safe = Number.isFinite(dueDay) && dueDay >= 1 ? Math.round(dueDay) : 1;
  return ((safe - 1) % 7) + 1; // 1 = Mon .. 7 = Sun
}

export function getMonthlyDueDate(
  dueDay: number,
  year: number,
  month: number
): CalendarDateParts {
  const maxDay = getDaysInMonth(month, year);
  const clamped = Math.min(Math.max(Math.round(dueDay || 1), 1), maxDay);
  return { year, month, day: clamped };
}

export function getWeeklyDueDate(
  dueDay: number,
  todayParts: CalendarDateParts
): CalendarDateParts {
  const weekStart = getIsoWeekStart(todayParts);
  const targetIsoWeekday = getWeeklyWeekday(dueDay);
  return addCalendarDays(weekStart, targetIsoWeekday - 1);
}

/**
 * Determine the canonical occurrence key for a reminder as of `now`.
 */
export function getOccurrenceInfo(
  reminder: Reminder,
  now: Date | number = new Date(),
  timeZone?: string
): { occurrenceKey: string; dueDate: CalendarDateParts; dueDateKey: string } {
  const todayParts = getCalendarDateParts(now, timeZone);

  if (reminder.frequency === 'WEEKLY') {
    const dueDate = getWeeklyDueDate(reminder.dueDay, todayParts);
    const weekStart = getIsoWeekStart(todayParts);
    return {
      occurrenceKey: `W-${partsToCalendarDate(weekStart)}`,
      dueDate,
      dueDateKey: partsToCalendarDate(dueDate),
    };
  }

  if (reminder.frequency === 'ONCE') {
    // Use reminder.targetDate if set, else clamp dueDay in the reminder's creation month
    const createdParts = getCalendarDateParts(reminder.createdAt || now, timeZone);
    const dueDate = reminder.dueDate
      ? parseOrFallback(reminder.dueDate, createdParts, reminder.dueDay)
      : getMonthlyDueDate(reminder.dueDay, createdParts.year, createdParts.month);
    return {
      occurrenceKey: 'once',
      dueDate,
      dueDateKey: partsToCalendarDate(dueDate),
    };
  }

  // MONTHLY (default)
  const dueDate = getMonthlyDueDate(reminder.dueDay, todayParts.year, todayParts.month);
  return {
    occurrenceKey: getMonthKey(todayParts),
    dueDate,
    dueDateKey: partsToCalendarDate(dueDate),
  };
}

function parseOrFallback(
  isoDate: string,
  fallbackParts: CalendarDateParts,
  dueDay: number
): CalendarDateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return getMonthlyDueDate(dueDay, fallbackParts.year, fallbackParts.month);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const maxDay = getDaysInMonth(month, year);
  if (month < 1 || month > 12 || day < 1 || day > maxDay) {
    return getMonthlyDueDate(dueDay, fallbackParts.year, fallbackParts.month);
  }
  return { year, month, day };
}

export function isOccurrencePaid(
  reminder: Reminder,
  occurrenceKey: string
): boolean {
  if (reminder.paidOccurrenceKeys && reminder.paidOccurrenceKeys.includes(occurrenceKey)) {
    return true;
  }
  if (reminder.frequency === 'ONCE') {
    // Legacy compatibility: any non-empty lastPaidMonth or matching occurrence marks ONCE completed permanently
    return Boolean(reminder.completed || reminder.lastPaidMonth);
  }
  // Legacy compatibility for MONTHLY records stored before paidOccurrenceKeys existed
  if (reminder.frequency === 'MONTHLY' && reminder.lastPaidMonth === occurrenceKey) {
    return true;
  }
  // Legacy compatibility for WEEKLY records only if lastPaidKey matches exactly
  return reminder.lastPaidMonth === occurrenceKey;
}

export function isOccurrenceSkipped(
  reminder: Reminder,
  occurrenceKey: string
): boolean {
  return Boolean(
    reminder.skippedOccurrenceKeys && reminder.skippedOccurrenceKeys.includes(occurrenceKey)
  );
}

export function getReminderStatus(
  reminder: Reminder,
  now: Date | number = new Date(),
  timeZone?: string
): ReminderComputedStatus {
  const todayParts = getCalendarDateParts(now, timeZone);
  const { occurrenceKey, dueDate, dueDateKey } = getOccurrenceInfo(reminder, now, timeZone);
  const daysDiff = diffCalendarDays(dueDate, todayParts);
  const isPaid = isOccurrencePaid(reminder, occurrenceKey);
  const isSkipped = !isPaid && isOccurrenceSkipped(reminder, occurrenceKey);

  if (isPaid) {
    const label =
      reminder.frequency === 'ONCE'
        ? 'Completed'
        : reminder.frequency === 'WEEKLY'
          ? 'Paid this week'
          : 'Paid this month';
    return {
      state: 'paid',
      label,
      isPaid: true,
      isSkipped: false,
      occurrenceKey,
      dueDate,
      dueDateKey,
      daysDiff,
    };
  }

  if (isSkipped) {
    return {
      state: 'skipped',
      label: reminder.frequency === 'WEEKLY' ? 'Skipped this week' : 'Skipped',
      isPaid: false,
      isSkipped: true,
      occurrenceKey,
      dueDate,
      dueDateKey,
      daysDiff,
    };
  }

  if (daysDiff < 0) {
    return {
      state: 'overdue',
      label: `Overdue ${Math.abs(daysDiff)}d`,
      isPaid: false,
      isSkipped: false,
      occurrenceKey,
      dueDate,
      dueDateKey,
      daysDiff,
    };
  }

  if (daysDiff === 0) {
    return {
      state: 'today',
      label: 'Due today',
      isPaid: false,
      isSkipped: false,
      occurrenceKey,
      dueDate,
      dueDateKey,
      daysDiff: 0,
    };
  }

  if (daysDiff <= 5) {
    return {
      state: 'soon',
      label: `Due in ${daysDiff}d`,
      isPaid: false,
      isSkipped: false,
      occurrenceKey,
      dueDate,
      dueDateKey,
      daysDiff,
    };
  }

  const label =
    reminder.frequency === 'WEEKLY'
      ? `Every ${WEEKDAY_NAMES[getWeeklyWeekday(reminder.dueDay) - 1]}`
      : reminder.frequency === 'ONCE'
        ? `Due ${dueDateKey}`
        : `Due day ${dueDate.day}`;

  return {
    state: 'upcoming',
    label,
    isPaid: false,
    isSkipped: false,
    occurrenceKey,
    dueDate,
    dueDateKey,
    daysDiff,
  };
}

export function countActionableReminders(
  reminders: readonly Reminder[],
  now: Date | number = new Date(),
  timeZone?: string
): number {
  let count = 0;
  for (const r of reminders) {
    const st = getReminderStatus(r, now, timeZone);
    if (
      !st.isPaid &&
      !st.isSkipped &&
      (st.state === 'overdue' || st.state === 'today' || st.state === 'soon')
    ) {
      count += 1;
    }
  }
  return count;
}

/**
 * Compute monthly-equivalent commitment across reminder frequencies
 * (used for Planner summary cards).
 */
export function getReminderMonthlyEquivalent(reminder: Reminder): number {
  if (reminder.frequency === 'ONCE') {
    return reminder.completed || reminder.lastPaidMonth ? 0 : reminder.amount;
  }
  if (reminder.frequency === 'WEEKLY') {
    return Math.round(reminder.amount * 4.3333 * 100) / 100;
  }
  return reminder.amount;
}

/**
 * Compute next occurrence key update payload when toggling paid state.
 * Preserves legacy `lastPaidMonth` format for MONTHLY reminders so older
 * clients / rules remain compatible.
 */
export function buildReminderPaidTogglePatch(
  reminder: Reminder,
  now: Date | number = new Date(),
  timeZone?: string
): {
  nextIsPaid: boolean;
  occurrenceKey: string;
  paidOccurrenceKeys: string[];
  skippedOccurrenceKeys: string[];
  completed: boolean;
  lastPaidMonth: string;
  dueDate: CalendarDateParts;
} {
  const { occurrenceKey, dueDate } = getOccurrenceInfo(reminder, now, timeZone);
  const currentlyPaid = isOccurrencePaid(reminder, occurrenceKey);
  const existingPaid = new Set(reminder.paidOccurrenceKeys ?? []);
  const existingSkipped = new Set(reminder.skippedOccurrenceKeys ?? []);

  // Keep legacy key in set if present
  if (reminder.lastPaidMonth && reminder.frequency === 'MONTHLY') {
    existingPaid.add(reminder.lastPaidMonth);
  }

  let nextIsPaid: boolean;
  if (currentlyPaid) {
    nextIsPaid = false;
    existingPaid.delete(occurrenceKey);
  } else {
    nextIsPaid = true;
    existingPaid.add(occurrenceKey);
    existingSkipped.delete(occurrenceKey);
  }

  // Keep bounded history (most recent 60 occurrences) to prevent unbounded Firestore arrays
  const paidArr = Array.from(existingPaid).slice(-60);
  const skippedArr = Array.from(existingSkipped).slice(-60);

  // Maintain valid legacy `lastPaidMonth` ("M-YYYY" or "") for Firestore rules compatibility
  const monthKey = getMonthKey(getCalendarDateParts(now, timeZone));
  const legacyLastPaid =
    reminder.frequency === 'MONTHLY'
      ? nextIsPaid
        ? monthKey
        : reminder.lastPaidMonth === monthKey
          ? ''
          : reminder.lastPaidMonth
      : nextIsPaid
        ? monthKey
        : '';

  return {
    nextIsPaid,
    occurrenceKey,
    paidOccurrenceKeys: paidArr,
    skippedOccurrenceKeys: skippedArr,
    completed: reminder.frequency === 'ONCE' ? nextIsPaid : false,
    lastPaidMonth: /^(([1-9]|1[0-2])-[0-9]{4})?$/.test(legacyLastPaid) ? legacyLastPaid : '',
    dueDate,
  };
}
