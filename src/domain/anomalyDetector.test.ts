import { describe, expect, it } from 'vitest';
import { Expense, Reminder, SpaceType } from '../types/models';
import {
  detectDuplicateExpenses,
  detectPriceHikes,
  syncBillHistorySnapshot,
} from './anomalyDetector';

function makeExpense(
  id: string,
  amount: number,
  categoryName: string,
  date: number,
  note = ''
): Expense {
  return {
    id,
    spaceType: SpaceType.PERSONAL,
    familyId: '',
    userId: 'u1',
    userName: 'Asha',
    userEmoji: 'avatar:family',
    amount,
    categoryId: 'c1',
    categoryName,
    categoryEmoji: 'icon:food',
    note,
    date,
    month: 4,
    year: 2026,
  };
}

function makeReminder(id: string, title: string, amount: number): Reminder {
  return {
    id,
    title,
    amount,
    dueDay: 5,
    frequency: 'MONTHLY',
    categoryName: 'Bills',
    categoryEmoji: 'icon:bolt',
    note: '',
    lastPaidMonth: '',
    createdAt: 1,
  };
}

describe('anomalyDetector', () => {
  it('flags identical amount + category within 24 hours as duplicate', () => {
    const base = new Date(2026, 3, 10, 12, 0).getTime();
    const groups = detectDuplicateExpenses([
      makeExpense('e1', 450, 'Food', base, 'Swiggy'),
      makeExpense('e2', 450, 'Food', base + 3600_000, 'Swiggy'),
      makeExpense('e3', 450, 'Food', base + 3 * 86_400_000, 'Later'),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].count).toBe(2);
    expect(groups[0].expenseIds).toEqual(['e1', 'e2']);
  });

  it('ignores explicit [Split] entries', () => {
    const base = new Date(2026, 3, 10, 12, 0).getTime();
    const groups = detectDuplicateExpenses([
      makeExpense('e1', 500, 'Food', base, '[Split] Dinner'),
      makeExpense('e2', 500, 'Food', base + 1000, '[Split] Dinner'),
    ]);
    expect(groups).toHaveLength(0);
  });

  it('detects recurring bill price hikes across snapshots', () => {
    const snap1 = syncBillHistorySnapshot([makeReminder('r1', 'Netflix', 499)], {}, 100);
    const snap2 = syncBillHistorySnapshot([makeReminder('r1', 'Netflix', 649)], snap1, 200);
    const hikes = detectPriceHikes([makeReminder('r1', 'Netflix', 649)], snap2);
    expect(hikes).toHaveLength(1);
    expect(hikes[0].previousAmount).toBe(499);
    expect(hikes[0].increaseAmount).toBe(150);
    expect(hikes[0].increasePct).toBe(30);
  });
});
