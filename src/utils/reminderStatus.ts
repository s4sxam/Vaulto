import { Reminder } from '../types/models';
import { getDaysInMonth } from './formatters';

export type ReminderState = 'paid' | 'overdue' | 'today' | 'soon' | 'upcoming';

export interface ReminderComputedStatus {
  state: ReminderState;
  label: string;
  isPaid: boolean;
  daysDiff: number; // positive = days left, 0 = today, negative = days overdue
}

export function getCurrentMonthKey(date = new Date()): string {
  return `${date.getMonth() + 1}-${date.getFullYear()}`;
}

export function getReminderStatus(
  reminder: Reminder,
  now = new Date()
): ReminderComputedStatus {
  const monthKey = getCurrentMonthKey(now);
  const isPaid = reminder.lastPaidMonth === monthKey;
  const maxDay = getDaysInMonth(now.getMonth() + 1, now.getFullYear());
  const effectiveDueDay = Math.min(reminder.dueDay, maxDay);
  const today = now.getDate();
  const daysDiff = effectiveDueDay - today;

  if (isPaid) {
    return {
      state: 'paid',
      label: 'Paid this month',
      isPaid: true,
      daysDiff,
    };
  }
  if (daysDiff < 0) {
    const overdue = Math.abs(daysDiff);
    return {
      state: 'overdue',
      label: `Overdue ${overdue}d`,
      isPaid: false,
      daysDiff,
    };
  }
  if (daysDiff === 0) {
    return {
      state: 'today',
      label: 'Due today',
      isPaid: false,
      daysDiff: 0,
    };
  }
  if (daysDiff <= 5) {
    return {
      state: 'soon',
      label: `Due in ${daysDiff}d`,
      isPaid: false,
      daysDiff,
    };
  }
  return {
    state: 'upcoming',
    label: `Due day ${effectiveDueDay}`,
    isPaid: false,
    daysDiff,
  };
}

export function countActionableReminders(reminders: Reminder[]): number {
  const now = new Date();
  return reminders.reduce((count, r) => {
    const st = getReminderStatus(r, now);
    if (!st.isPaid && (st.state === 'overdue' || st.state === 'today' || st.state === 'soon')) {
      return count + 1;
    }
    return count;
  }, 0);
}
