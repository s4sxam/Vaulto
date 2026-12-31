import {
  CalendarDateParts,
  getCalendarDateParts,
  getMonthKey,
} from '../domain/dates';
import {
  buildReminderPaidTogglePatch,
  countActionableReminders,
  getOccurrenceInfo,
  getReminderMonthlyEquivalent,
  getReminderStatus,
  getWeeklyWeekday,
  ReminderComputedStatus,
  ReminderState,
} from '../domain/recurrence';

export type { ReminderComputedStatus, ReminderState, CalendarDateParts };
export {
  buildReminderPaidTogglePatch,
  countActionableReminders,
  getOccurrenceInfo,
  getReminderMonthlyEquivalent,
  getReminderStatus,
  getWeeklyWeekday,
};

export function getCurrentMonthKey(date: Date | number = new Date(), timeZone?: string): string {
  return getMonthKey(getCalendarDateParts(date, timeZone));
}
