import { describe, expect, it } from 'vitest';
import { SpaceType } from '../types/models';
import { DEFAULT_ALERT_RULES, evaluateSpendingAlerts, sanitizeAlertRules } from './alerts';

describe('spending alerts', () => {
  it('flags monthly threshold, category cap, and large expense alerts', () => {
    const alerts = evaluateSpendingAlerts({
      rules: DEFAULT_ALERT_RULES,
      budget: 10000,
      totalSpent: 9000,
      categoryBudgets: [{ id: 'c1', categoryName: 'Food', limit: 2000 }],
      expenses: [
        {
          id: 'e1',
          spaceType: SpaceType.PERSONAL,
          familyId: '',
          userId: 'u1',
          userName: 'A',
          userEmoji: 'avatar:family',
          categoryId: 'food',
          categoryName: 'Food',
          categoryEmoji: 'icon:food',
          amount: 2100,
          note: 'Dinner party',
          month: 12,
          year: 2026,
          date: 1000,
        },
        {
          id: 'e2',
          spaceType: SpaceType.PERSONAL,
          familyId: '',
          userId: 'u1',
          userName: 'A',
          userEmoji: 'avatar:family',
          categoryId: 'shopping',
          categoryName: 'Shopping',
          categoryEmoji: 'icon:shopping',
          amount: 6900,
          note: 'Monitor',
          month: 12,
          year: 2026,
          date: 2000,
        },
      ],
      formatAmount: (n) => `₹${n}`,
    });
    expect(alerts.map((a) => a.id)).toEqual([
      'monthly-warn',
      'cat-over-Food',
      'large-e2',
    ]);
  });

  it('sanitizes invalid alert rules safely', () => {
    expect(
      sanitizeAlertRules({ largeExpenseThreshold: -50, monthlyBudgetWarnPct: 999, categoryWarnPct: 0 })
    ).toEqual({
      largeExpenseThreshold: 100,
      monthlyBudgetWarnPct: 100,
      categoryWarnPct: 0,
    });
  });
});
