import { describe, expect, it } from 'vitest';
import { Reminder, SpaceType } from '../types/models';
import { computeCashflowForecast } from './cashflowForecast';

function makeReminder(id: string, title: string, amount: number, dueDay: number): Reminder {
  return {
    id,
    title,
    amount,
    dueDay,
    frequency: 'MONTHLY',
    categoryName: 'Bills',
    categoryEmoji: 'icon:bolt',
    note: '',
    lastPaidMonth: '',
    createdAt: 1,
  };
}

// Keep unused SpaceType import clean check
void SpaceType;

describe('computeCashflowForecast', () => {
  it('subtracts unpaid bills due before month-end from remaining budget', () => {
    const now = new Date(2026, 3, 21); // April 21, 2026 -> 10 days left including today
    const res = computeCashflowForecast({
      effectiveBudget: 30000,
      remainingBudget: 12000,
      reminders: [
        makeReminder('r1', 'WiFi', 1000, 25),
        makeReminder('r2', 'Rent', 5000, 28),
      ],
      month: 4,
      year: 2026,
      now,
    });
    expect(res.upcomingBillsTotal).toBe(6000);
    expect(res.trueSpendablePool).toBe(6000);
    expect(res.safeToSpendPerDay).toBe(600);
    expect(res.status).toBe('healthy');
  });

  it('flags shortfall when upcoming bills exceed remaining budget', () => {
    const now = new Date(2026, 3, 25);
    const res = computeCashflowForecast({
      effectiveBudget: 10000,
      remainingBudget: 2000,
      reminders: [makeReminder('r1', 'Rent', 5000, 28)],
      month: 4,
      year: 2026,
      now,
    });
    expect(res.trueSpendablePool).toBe(-3000);
    expect(res.safeToSpendPerDay).toBe(0);
    expect(res.status).toBe('shortfall');
  });
});
