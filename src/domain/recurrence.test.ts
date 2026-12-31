import { describe, expect, it } from 'vitest';
import { Reminder } from '../types/models';
import {
  buildReminderPaidTogglePatch,
  countActionableReminders,
  getOccurrenceInfo,
  getReminderMonthlyEquivalent,
  getReminderStatus,
} from './recurrence';

function makeReminder(overrides: Partial<Reminder>): Reminder {
  return {
    id: 'r1',
    title: 'Test Bill',
    amount: 1000,
    dueDay: 15,
    frequency: 'MONTHLY',
    categoryName: 'Bills',
    categoryEmoji: 'icon:bolt',
    note: '',
    lastPaidMonth: '',
    createdAt: Date.UTC(2026, 0, 5, 10, 0, 0),
    ...overrides,
  };
}

describe('recurrence engine', () => {
  it('tracks WEEKLY occurrences by ISO week so paying week 1 does not pay week 2', () => {
    const weekly = makeReminder({ frequency: 'WEEKLY', dueDay: 3 }); // Wednesday
    const week1Wed = Date.UTC(2026, 3, 8, 10, 0, 0); // Wed 2026-04-08
    const week2Wed = Date.UTC(2026, 3, 15, 10, 0, 0); // Wed 2026-04-15

    const occ1 = getOccurrenceInfo(weekly, week1Wed, 'UTC');
    expect(occ1.occurrenceKey).toBe('W-2026-04-06');

    const patch = buildReminderPaidTogglePatch(weekly, week1Wed, 'UTC');
    expect(patch.nextIsPaid).toBe(true);
    const updated: Reminder = {
      ...weekly,
      lastPaidMonth: patch.lastPaidMonth,
      paidOccurrenceKeys: patch.paidOccurrenceKeys,
      skippedOccurrenceKeys: patch.skippedOccurrenceKeys,
      completed: patch.completed,
    };

    expect(getReminderStatus(updated, week1Wed, 'UTC').isPaid).toBe(true);
    expect(getReminderStatus(updated, week2Wed, 'UTC').isPaid).toBe(false);
    expect(getReminderStatus(updated, week2Wed, 'UTC').state).toBe('today');
  });

  it('completes ONCE reminders permanently so they never regenerate next month', () => {
    const once = makeReminder({
      frequency: 'ONCE',
      dueDate: '2026-04-10',
    });
    const apr10 = Date.UTC(2026, 3, 10, 10, 0, 0);
    const may10 = Date.UTC(2026, 4, 10, 10, 0, 0);

    const patch = buildReminderPaidTogglePatch(once, apr10, 'UTC');
    const done: Reminder = {
      ...once,
      lastPaidMonth: patch.lastPaidMonth,
      paidOccurrenceKeys: patch.paidOccurrenceKeys,
      completed: patch.completed,
    };
    expect(done.completed).toBe(true);
    expect(getReminderStatus(done, may10, 'UTC').state).toBe('paid');
    expect(getReminderStatus(done, may10, 'UTC').label).toBe('Completed');
    expect(getReminderMonthlyEquivalent(done)).toBe(0);
  });

  it('clamps MONTHLY dueDay 31 to month-end including leap-year February', () => {
    const rent = makeReminder({ dueDay: 31 });
    expect(getOccurrenceInfo(rent, Date.UTC(2024, 1, 10), 'UTC').dueDateKey).toBe('2024-02-29');
    expect(getOccurrenceInfo(rent, Date.UTC(2026, 1, 10), 'UTC').dueDateKey).toBe('2026-02-28');
    expect(getOccurrenceInfo(rent, Date.UTC(2026, 3, 10), 'UTC').dueDateKey).toBe('2026-04-30');
  });

  it('preserves legacy lastPaidMonth compatibility for MONTHLY reminders', () => {
    const legacyPaid = makeReminder({ dueDay: 5, lastPaidMonth: '4-2026' });
    const status = getReminderStatus(legacyPaid, Date.UTC(2026, 3, 12), 'UTC');
    expect(status.isPaid).toBe(true);
    expect(status.state).toBe('paid');
  });

  it('supports skipped occurrences and excludes them from actionable badge count', () => {
    const skipped = makeReminder({
      dueDay: 10,
      skippedOccurrenceKeys: ['4-2026'],
    });
    const overdue = makeReminder({ id: 'r2', dueDay: 2 });
    const now = Date.UTC(2026, 3, 12, 10, 0, 0);

    expect(getReminderStatus(skipped, now, 'UTC').state).toBe('skipped');
    expect(getReminderStatus(overdue, now, 'UTC').state).toBe('overdue');
    expect(countActionableReminders([skipped, overdue], now, 'UTC')).toBe(1);
  });

  it('computes monthly equivalent correctly across frequencies', () => {
    expect(getReminderMonthlyEquivalent(makeReminder({ frequency: 'WEEKLY', amount: 100 }))).toBe(
      433.33
    );
    expect(getReminderMonthlyEquivalent(makeReminder({ frequency: 'MONTHLY', amount: 5000 }))).toBe(
      5000
    );
  });
});
