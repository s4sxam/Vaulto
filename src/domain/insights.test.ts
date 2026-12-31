import { describe, expect, it } from 'vitest';
import {
  buildWrappedShareText,
  computeCalendarHeatmap,
  computeMonthlyWrapped,
  computeSpendStreak,
} from './insights';
import { Expense, SpaceType } from '../types/models';

function makeExpense(day: number, amount: number, categoryName = 'Food', paymentMethod: 'UPI' | 'CARD' = 'UPI'): Expense {
  return {
    id: `e_${day}_${amount}`,
    spaceType: SpaceType.PERSONAL,
    familyId: '',
    userId: 'u1',
    userName: 'Test',
    userEmoji: 'avatar:family',
    categoryId: 'c1',
    categoryName,
    categoryEmoji: 'icon:food',
    amount,
    note: '',
    month: 4,
    year: 2026,
    date: new Date(2026, 3, day, 12, 0, 0).getTime(),
    paymentMethod,
  };
}

describe('insights domain', () => {
  it('computes spend streaks relative to daily allowance', () => {
    const expenses = [
      makeExpense(1, 200),
      makeExpense(2, 500),
      makeExpense(3, 1500), // over 1000/day allowance
      makeExpense(4, 300),
      makeExpense(5, 0),
    ];
    // April has 30 days -> budget 30000 => 1000/day allowance
    const streak = computeSpendStreak({
      expenses,
      budget: 30000,
      month: 4,
      year: 2026,
      now: new Date(2026, 3, 5, 20, 0, 0),
    });
    expect(streak.dailyAllowance).toBe(1000);
    expect(streak.mode).toBe('allowance');
    expect(streak.currentStreak).toBe(27); // days 4..30
    expect(streak.bestStreak).toBe(27);
  });

  it('tracks zero-spend days when no budget is set', () => {
    const expenses = [makeExpense(1, 400), makeExpense(4, 100)];
    const streak = computeSpendStreak({
      expenses,
      budget: 0,
      month: 4,
      year: 2026,
    });
    expect(streak.mode).toBe('zero_spend');
    expect(streak.greenDays).toBe(28);
    expect(streak.currentStreak).toBe(26);
  });

  it('computes monthly wrapped metrics and share text', () => {
    const expenses = [
      makeExpense(1, 1200, 'Bills', 'CARD'),
      makeExpense(2, 400, 'Food', 'UPI'),
      makeExpense(2, 600, 'Food', 'UPI'),
    ];
    const wrapped = computeMonthlyWrapped({
      expenses,
      budget: 10000,
      totalIncome: 20000,
      month: 4,
      year: 2026,
    });
    expect(wrapped.totalSpent).toBe(2200);
    expect(wrapped.topCategory?.name).toBe('Bills');
    expect(wrapped.biggestDay).toEqual({ day: 1, amount: 1200, count: 1 });
    expect(wrapped.savingsRatePct).toBe(89);
    expect(wrapped.noSpendDays).toBe(28);

    const text = buildWrappedShareText(wrapped, 'April 2026', (n) => `₹${n}`);
    expect(text).toContain('Vaulto Monthly Wrapped — April 2026');
    expect(text).toContain('Savings rate: 89%');
  });

  it('builds calendar heatmap aligned to Monday with intensity levels', () => {
    const expenses = [
      makeExpense(1, 200),
      makeExpense(2, 900),
      makeExpense(3, 1800),
    ];
    const data = computeCalendarHeatmap({
      expenses,
      budget: 30000,
      month: 4,
      year: 2026,
    });
    // April 1, 2026 is Wednesday -> Mon=0, Tue=1, Wed=2
    expect(data.firstWeekdayMon).toBe(2);
    expect(data.cells).toHaveLength(30);
    expect(data.cells[0].level).toBe(1);
    expect(data.cells[1].level).toBe(3);
    expect(data.cells[2].isOverAllowance).toBe(true);
    expect(data.cells[2].level).toBe(4);
    expect(data.cells[3].level).toBe(0);
  });
});
